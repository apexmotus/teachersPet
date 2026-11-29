'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { siteUrlFor } from '@/lib/site-url'
import { revalidatePath } from 'next/cache'
import { emailLayout, escapeHtml, sendEmail } from '@/lib/email'
import { createInviteToken } from '@/lib/invite-token'
import { SCHOOL_ADMIN_ROLES } from '@/lib/membership'
import {
  INVITE_VALID_DAYS,
  normaliseStaffInput,
  validateStaffInput,
  type EmailStatus,
  type StaffInput,
} from '@/lib/staff'

type Admin = ReturnType<typeof createAdminClient>
type Result = { ok: true; emailSent: boolean } | { ok: false; error: string }
type SimpleResult = { ok: true } | { ok: false; error: string }

/** Approved Principal or Deputy Principal (spec: they add and manage staff). */
async function getSchoolAdminContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase
    .from('profiles')
    .select('school_id, role, membership_status, name, surname, schools(name)')
    .eq('id', user.id)
    .single()
  if (!profile?.school_id || profile.membership_status !== 'approved') return null
  if (!SCHOOL_ADMIN_ROLES.includes(profile.role)) return null
  const school = profile.schools as unknown as { name: string } | null
  return {
    userId: user.id,
    schoolId: profile.school_id,
    schoolName: school?.name ?? 'your school',
    inviterName: `${profile.name} ${profile.surname}`.trim() || 'Your principal',
  }
}
type AdminContext = NonNullable<Awaited<ReturnType<typeof getSchoolAdminContext>>>

const UNAUTHORIZED = 'Only the principal or a deputy principal can manage staff.'

// ── Account lookup ──────────────────────────────────────────────────────────

type ExistingAccount = { id: string; email: string; signed_in: boolean }

async function findAccounts(admin: Admin, emails: string[]): Promise<Map<string, ExistingAccount>> {
  if (!emails.length) return new Map()
  // existing_account_emails is a service_role-only RPC (migration 003);
  // the Database type leaves Functions empty, so the call is typed by hand.
  const rpc = admin.rpc as unknown as (
    fn: 'existing_account_emails',
    args: { p_emails: string[] },
  ) => PromiseLike<{ data: ExistingAccount[] | null; error: { message: string } | null }>
  const { data, error } = await rpc.call(admin, 'existing_account_emails', { p_emails: emails })
  if (error) throw new Error(error.message)
  return new Map((data ?? []).map((a) => [a.email, a]))
}

async function classifyEmails(admin: Admin, schoolId: string, emails: string[]): Promise<Record<string, EmailStatus>> {
  const [accounts, { data: invites }] = await Promise.all([
    findAccounts(admin, emails),
    admin
      .from('staff_invitations')
      .select('email, accepted_at')
      .eq('school_id', schoolId)
      .in('email', emails),
  ])
  const pendingInvites = new Set((invites ?? []).filter((i) => !i.accepted_at).map((i) => i.email.toLowerCase()))

  const result: Record<string, EmailStatus> = {}
  for (const email of emails) {
    const account = accounts.get(email)
    if (pendingInvites.has(email) && !account?.signed_in) result[email] = 'invited'
    else if (account) result[email] = 'active'
    else result[email] = 'new'
  }
  return result
}

/** CSV preview: what will happen to each email. */
export async function checkStaffEmails(emails: string[]): Promise<Record<string, EmailStatus> | { error: string }> {
  const ctx = await getSchoolAdminContext()
  if (!ctx) return { error: UNAUTHORIZED }
  const unique = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, 1000)
  try {
    return await classifyEmails(createAdminClient(), ctx.schoolId, unique)
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Could not check emails.' }
  }
}

// ── Create + invite ─────────────────────────────────────────────────────────

/**
 * Creates the auth user, a pre-approved profile with the admin's details and
 * an invitation with a 7-day password link. The staff_invitations row must
 * exist before the auth user: handle_new_user() reads it to link the account.
 */
async function createStaffAccount(admin: Admin, ctx: AdminContext, input: StaffInput): Promise<Result> {
  const { error: inviteErr } = await admin.from('staff_invitations').insert({
    school_id: ctx.schoolId,
    email: input.email,
    role: input.role,
    invited_by: ctx.userId,
  })
  if (inviteErr) {
    return inviteErr.code === '23505'
      ? { ok: false, error: 'This person has already been invited. Re-send their invitation instead.' }
      : { ok: false, error: inviteErr.message }
  }

  const { data: created, error: userErr } = await admin.auth.admin.createUser({
    email: input.email,
    email_confirm: false,
  })
  if (userErr || !created.user) {
    await admin.from('staff_invitations').delete().eq('school_id', ctx.schoolId).eq('email', input.email)
    const exists = userErr?.code === 'email_exists' || /already (been )?registered/i.test(userErr?.message ?? '')
    return {
      ok: false,
      error: exists ? 'This email already belongs to an active account.' : (userErr?.message ?? 'Could not create the account.'),
    }
  }

  const userId = created.user.id
  const now = new Date().toISOString()
  // Set membership explicitly too, in case the trigger matched an older invite
  const { error: profileErr } = await admin
    .from('profiles')
    .update({
      name: input.name,
      surname: input.surname,
      phone: input.phone || null,
      id_number: input.idNumber || null,
      role: input.role,
      school_id: ctx.schoolId,
      membership_status: 'approved',
      approved_by: ctx.userId,
      approved_at: now,
      onboarding_complete: false,
    })
    .eq('id', userId)
  if (profileErr) {
    await admin.auth.admin.deleteUser(userId)
    await admin.from('staff_invitations').delete().eq('school_id', ctx.schoolId).eq('email', input.email)
    return { ok: false, error: profileErr.message }
  }

  return issueInvite(admin, ctx, { email: input.email, name: input.name, userId })
}

/** New token, fresh 7-day expiry, email it. Used by add and re-send. */
async function issueInvite(
  admin: Admin,
  ctx: AdminContext,
  params: { email: string; name: string; userId: string },
): Promise<Result> {
  const { token, hash, expiresAt } = createInviteToken()
  const { error } = await admin
    .from('staff_invitations')
    .update({ user_id: params.userId, token_hash: hash, expires_at: expiresAt })
    .eq('school_id', ctx.schoolId)
    .eq('email', params.email)
    .is('accepted_at', null)
  if (error) return { ok: false, error: error.message }

  const url = siteUrlFor(`/set-password?token=${token}`)
  const sent = await sendEmail({
    to: params.email,
    subject: `You've been added to ${ctx.schoolName} on Teacher's PET`,
    text: `Hi ${params.name},\n\n${ctx.inviterName} added you to ${ctx.schoolName} on Teacher's PET.\n\nCreate your password to get started (link valid for ${INVITE_VALID_DAYS} days):\n${url}`,
    html: emailLayout({
      heading: `Welcome to ${ctx.schoolName}`,
      body: `<p>Hi ${escapeHtml(params.name)},</p>
        <p><strong>${escapeHtml(ctx.inviterName)}</strong> added you to <strong>${escapeHtml(ctx.schoolName)}</strong>
        on Teacher&#39;s PET. Create your password to get started.</p>`,
      cta: { label: 'Create your password', url },
      footnote: `This link is valid for ${INVITE_VALID_DAYS} days. If it expires, ask your school to re-send it.`,
    }),
  })

  if (!sent.ok && process.env.NODE_ENV !== 'production') {
    // Local dev without Resend: the link is otherwise unreachable
    console.info(`[staff] password link for ${params.email}: ${url}`)
  }
  return { ok: true, emailSent: sent.ok }
}

export async function addStaffMember(raw: StaffInput): Promise<Result> {
  const ctx = await getSchoolAdminContext()
  if (!ctx) return { ok: false, error: UNAUTHORIZED }

  const input = normaliseStaffInput(raw)
  const errors = validateStaffInput(input)
  if (errors.length) return { ok: false, error: errors.join('. ') + '.' }

  const admin = createAdminClient()
  const status = (await classifyEmails(admin, ctx.schoolId, [input.email]))[input.email]
  if (status === 'active') return { ok: false, error: 'This email already belongs to an active account.' }
  if (status === 'invited') {
    return { ok: false, error: 'This person has already been invited. Re-send their invitation from the list below.' }
  }

  const result = await createStaffAccount(admin, ctx, input)
  revalidatePath('/staff')
  return result
}

export type StaffImportResult = {
  added: number
  resent: number
  emailsFailed: number
  failed: { email: string; error: string }[]
}

/**
 * CSV import. Rows are re-validated here — the client preview is only a
 * convenience. `resendEmails` are already-invited people to re-send to.
 */
export async function importStaff(
  rows: StaffInput[],
  resendEmails: string[],
): Promise<StaffImportResult | { error: string }> {
  const ctx = await getSchoolAdminContext()
  if (!ctx) return { error: UNAUTHORIZED }
  if (rows.length > 1000) return { error: 'Import at most 1,000 rows at a time.' }

  const admin = createAdminClient()
  const result: StaffImportResult = { added: 0, resent: 0, emailsFailed: 0, failed: [] }

  const inputs = rows.map(normaliseStaffInput)
  const resend = new Set(resendEmails.map((e) => e.trim().toLowerCase()))
  const statuses = await classifyEmails(admin, ctx.schoolId, [...new Set([...inputs.map((i) => i.email), ...resend])])
  const seen = new Set<string>()

  for (const input of inputs) {
    const errors = validateStaffInput(input)
    if (errors.length) { result.failed.push({ email: input.email || '(blank)', error: errors.join('. ') }); continue }
    if (seen.has(input.email)) { result.failed.push({ email: input.email, error: 'Duplicate in file' }); continue }
    seen.add(input.email)

    const status = statuses[input.email]
    if (status === 'active') { result.failed.push({ email: input.email, error: 'Already has an active account' }); continue }
    if (status === 'invited') {
      if (!resend.has(input.email)) { result.failed.push({ email: input.email, error: 'Already invited (not re-sent)' }); continue }
      const r = await resendByEmail(admin, ctx, input.email)
      if (r.ok) { result.resent++; if (!r.emailSent) result.emailsFailed++ }
      else result.failed.push({ email: input.email, error: r.error })
      continue
    }

    const r = await createStaffAccount(admin, ctx, input)
    if (r.ok) { result.added++; if (!r.emailSent) result.emailsFailed++ }
    else result.failed.push({ email: input.email, error: r.error })
  }

  revalidatePath('/staff')
  return result
}

// ── Re-send / revoke ────────────────────────────────────────────────────────

async function resendByEmail(admin: Admin, ctx: AdminContext, email: string): Promise<Result> {
  const { data: inv } = await admin
    .from('staff_invitations')
    .select('id, email, role, user_id, accepted_at')
    .eq('school_id', ctx.schoolId)
    .eq('email', email)
    .maybeSingle()
  if (!inv) return { ok: false, error: 'Invitation not found.' }
  if (inv.accepted_at) return { ok: false, error: 'This invitation has already been accepted.' }

  let userId = inv.user_id
  if (!userId) {
    // Invited under the old Supabase-email flow: adopt that unused account
    const account = (await findAccounts(admin, [email])).get(email)
    if (!account) return { ok: false, error: 'No account found for this invitation. Revoke it and add the person again.' }
    if (account.signed_in) return { ok: false, error: 'This person already has an active account.' }
    userId = account.id
    await admin
      .from('profiles')
      .update({
        school_id: ctx.schoolId,
        role: inv.role,
        membership_status: 'approved',
        approved_by: ctx.userId,
        approved_at: new Date().toISOString(),
      })
      .eq('id', userId)
  }

  const { data: profile } = await admin.from('profiles').select('name').eq('id', userId).single()
  return issueInvite(admin, ctx, { email, name: profile?.name || 'there', userId })
}

export async function resendInvitation(id: string): Promise<Result> {
  const ctx = await getSchoolAdminContext()
  if (!ctx) return { ok: false, error: UNAUTHORIZED }

  const admin = createAdminClient()
  const { data: inv } = await admin
    .from('staff_invitations')
    .select('email')
    .eq('id', id)
    .eq('school_id', ctx.schoolId)
    .maybeSingle()
  if (!inv) return { ok: false, error: 'Invitation not found.' }

  const result = await resendByEmail(admin, ctx, inv.email.toLowerCase())
  revalidatePath('/staff')
  return result
}

/** Cancel an unaccepted invitation and delete the never-used account behind it. */
export async function revokeInvitation(id: string): Promise<SimpleResult> {
  const ctx = await getSchoolAdminContext()
  if (!ctx) return { ok: false, error: UNAUTHORIZED }

  const admin = createAdminClient()
  const { data: inv } = await admin
    .from('staff_invitations')
    .select('id, user_id, accepted_at')
    .eq('id', id)
    .eq('school_id', ctx.schoolId)
    .maybeSingle()
  if (!inv) return { ok: false, error: 'Invitation not found.' }
  if (inv.accepted_at) return { ok: false, error: 'This person has already joined. Remove them from staff instead.' }

  if (inv.user_id) {
    const { data } = await admin.auth.admin.getUserById(inv.user_id)
    // Only delete accounts that have never been used
    if (data.user && !data.user.last_sign_in_at) {
      const { error } = await admin.auth.admin.deleteUser(inv.user_id)
      if (error) return { ok: false, error: error.message }
    }
  }

  // The user delete cascades to the invitation; this covers the other cases
  await admin.from('staff_invitations').delete().eq('id', id)

  revalidatePath('/staff')
  return { ok: true }
}
