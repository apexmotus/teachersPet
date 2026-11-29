import { createAdminClient } from '@/lib/supabase/admin'
import { siteUrlFor } from '@/lib/site-url'
import { emailLayout, escapeHtml, sendEmail } from '@/lib/email'
import type { Role } from '@/lib/types/database'

/**
 * School membership workflow (spec section 3). Server-only: uses the
 * service-role client, because a pending user cannot read their requested
 * school or write notifications for the school's approvers under RLS.
 */

type Admin = ReturnType<typeof createAdminClient>

export const ROLE_LABELS: Record<Role, string> = {
  teacher: 'Teacher',
  dh: 'Departmental Head',
  dp: 'Deputy Principal',
  principal: 'Principal',
}

export const SCHOOL_ADMIN_ROLES: Role[] = ['principal', 'dp']

/** Days a rejected account is kept before the nightly cleanup deletes it. */
export const REJECTED_RETENTION_DAYS = 5

export function deletionDate(rejectedAt: string): Date {
  return new Date(new Date(rejectedAt).getTime() + REJECTED_RETENTION_DAYS * 24 * 60 * 60 * 1000)
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Find a school by directory selection (id) or join code. */
export async function findSchool(
  admin: Admin,
  target: { schoolId?: string; joinCode?: string },
): Promise<{ id: string; name: string; join_code: string } | null> {
  if (target.schoolId) {
    const { data } = await admin
      .from('schools')
      .select('id, name, join_code')
      .eq('id', target.schoolId)
      .maybeSingle()
    return data
  }
  const code = target.joinCode?.trim().toUpperCase()
  if (!code) return null
  const { data } = await admin
    .from('schools')
    .select('id, name, join_code')
    .eq('join_code', code)
    .maybeSingle()
  return data
}

/**
 * Put the user in the school's approval queue and tell the school admins.
 * Clears any earlier rejection, which also cancels the scheduled deletion.
 */
export async function submitJoinRequest(
  admin: Admin,
  userId: string,
  school: { id: string; name: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: profile, error } = await admin
    .from('profiles')
    .update({
      school_id: school.id,
      membership_status: 'pending',
      requested_at: new Date().toISOString(),
      approved_by: null,
      approved_at: null,
      rejected_at: null,
      rejection_reason: null,
    })
    .eq('id', userId)
    .select('name, surname, role')
    .single()

  if (error || !profile) return { ok: false, error: error?.message ?? 'Could not submit your request.' }

  await notifyApprovers(admin, {
    userId,
    school,
    requesterName: `${profile.name} ${profile.surname}`.trim() || 'A new staff member',
    requestedRole: profile.role,
  })
  return { ok: true }
}

async function notifyApprovers(
  admin: Admin,
  params: { userId: string; school: { id: string; name: string }; requesterName: string; requestedRole: Role },
) {
  try {
    const { data: approvers } = await admin
      .from('profiles')
      .select('id')
      .eq('school_id', params.school.id)
      .eq('membership_status', 'approved')
      .in('role', SCHOOL_ADMIN_ROLES)

    if (!approvers?.length) return

    const roleLabel = ROLE_LABELS[params.requestedRole]
    await admin.from('notifications').insert(
      approvers.map((a) => ({
        user_id: a.id,
        school_id: params.school.id,
        type: 'staff_join_request' as const,
        title: 'New request to join your school',
        body: `${params.requesterName} wants to join as ${roleLabel}.`,
        data: { profile_id: params.userId },
      })),
    )

    const emails = await emailsFor(admin, approvers.map((a) => a.id))
    if (!emails.length) return
    const url = siteUrlFor('/staff')
    await sendEmail({
      to: emails,
      subject: `${params.requesterName} wants to join ${params.school.name}`,
      text: `${params.requesterName} has asked to join ${params.school.name} on Teacher's PET as ${roleLabel}.\n\nReview the request: ${url}`,
      html: emailLayout({
        heading: 'New request to join your school',
        body: `<p><strong>${escapeHtml(params.requesterName)}</strong> has asked to join
          <strong>${escapeHtml(params.school.name)}</strong> as <strong>${roleLabel}</strong>.</p>
          <p>They can't see any school information until you or another principal or deputy principal approves them.</p>`,
        cta: { label: 'Review request', url },
      }),
    })
  } catch (e) {
    // Best-effort: the request itself has already been saved
    console.error('[membership] notifying approvers failed', e)
  }
}

export async function sendDecisionEmail(
  admin: Admin,
  params:
    | { decision: 'approved'; userId: string; schoolName: string }
    | { decision: 'rejected'; userId: string; schoolName: string; reason: string | null; rejectedAt: string },
) {
  const [email] = await emailsFor(admin, [params.userId])
  if (!email) return

  if (params.decision === 'approved') {
    const url = siteUrlFor('/login')
    await sendEmail({
      to: email,
      subject: `You've been approved to join ${params.schoolName}`,
      text: `Your request to join ${params.schoolName} on Teacher's PET has been approved. Sign in: ${url}`,
      html: emailLayout({
        heading: "You're in!",
        body: `<p>Your request to join <strong>${escapeHtml(params.schoolName)}</strong> has been approved.
          You now have full access to Teacher's PET.</p>`,
        cta: { label: 'Sign in', url },
      }),
    })
    return
  }

  const deleteOn = formatDate(deletionDate(params.rejectedAt))
  const reasonText = params.reason ? `\n\nReason: ${params.reason}` : ''
  await sendEmail({
    to: email,
    subject: `Your request to join ${params.schoolName} was declined`,
    text: `Your request to join ${params.schoolName} on Teacher's PET was declined.${reasonText}\n\nYou can sign in to request a different school. If you don't, your account will be deleted on ${deleteOn}.`,
    html: emailLayout({
      heading: 'Your request was declined',
      body: `<p>Your request to join <strong>${escapeHtml(params.schoolName)}</strong> was declined.</p>
        ${params.reason ? `<p style="background:#F9FAFB;border-left:3px solid #D1D5DB;padding:8px 12px">${escapeHtml(params.reason)}</p>` : ''}
        <p>If you joined the wrong school, sign in to choose a different one.
        Otherwise your account will be deleted on <strong>${deleteOn}</strong>.</p>`,
      cta: { label: 'Choose a different school', url: siteUrlFor('/login') },
    }),
  })
}

/** Email addresses live in auth.users, not profiles. */
export async function emailsFor(admin: Admin, userIds: string[]): Promise<string[]> {
  const results = await Promise.all(userIds.map((id) => admin.auth.admin.getUserById(id)))
  return results.map((r) => r.data.user?.email).filter((e): e is string => !!e)
}
