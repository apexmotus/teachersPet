'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { SCHOOL_ADMIN_ROLES, sendDecisionEmail } from '@/lib/membership'

type Result = { ok: true } | { ok: false; error: string }

/** Approved Principal or Deputy Principal of a school. */
async function getSchoolAdminContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase
    .from('profiles')
    .select('school_id, role, membership_status')
    .eq('id', user.id)
    .single()
  if (!profile?.school_id || profile.membership_status !== 'approved') return null
  if (!SCHOOL_ADMIN_ROLES.includes(profile.role)) return null
  return { user, schoolId: profile.school_id }
}

/** Load a pending request that belongs to the admin's school. */
async function getPendingRequest(admin: ReturnType<typeof createAdminClient>, schoolId: string, profileId: string) {
  const { data } = await admin
    .from('profiles')
    .select('id, membership_status, school_id, schools(name)')
    .eq('id', profileId)
    .eq('school_id', schoolId)
    .eq('membership_status', 'pending')
    .maybeSingle()
  if (!data) return null
  const schools = data.schools as unknown as { name: string } | null
  return { id: data.id, schoolName: schools?.name ?? 'your school' }
}

export async function approveMember(profileId: string): Promise<Result> {
  const ctx = await getSchoolAdminContext()
  if (!ctx) return { ok: false, error: 'Only the principal or a deputy principal can approve staff.' }

  const admin = createAdminClient()
  const request = await getPendingRequest(admin, ctx.schoolId, profileId)
  if (!request) return { ok: false, error: 'This request is no longer pending.' }

  const { error } = await admin
    .from('profiles')
    .update({
      membership_status: 'approved',
      approved_by: ctx.user.id,
      approved_at: new Date().toISOString(),
    })
    .eq('id', profileId)
    .eq('membership_status', 'pending')
  if (error) return { ok: false, error: error.message }

  await clearRequestNotifications(admin, profileId)
  await sendDecisionEmail(admin, { decision: 'approved', userId: profileId, schoolName: request.schoolName })

  revalidatePath('/staff')
  revalidatePath('/', 'layout')
  return { ok: true }
}

export async function rejectMember(profileId: string, reason?: string): Promise<Result> {
  const ctx = await getSchoolAdminContext()
  if (!ctx) return { ok: false, error: 'Only the principal or a deputy principal can reject requests.' }

  const trimmed = reason?.trim().slice(0, 500) || null
  const admin = createAdminClient()
  const request = await getPendingRequest(admin, ctx.schoolId, profileId)
  if (!request) return { ok: false, error: 'This request is no longer pending.' }

  const rejectedAt = new Date().toISOString()
  // school_id is kept so the user can see which school declined them;
  // get_my_school_id() ignores non-approved members, so it grants no access.
  const { error } = await admin
    .from('profiles')
    .update({
      membership_status: 'rejected',
      rejected_at: rejectedAt,
      rejection_reason: trimmed,
    })
    .eq('id', profileId)
    .eq('membership_status', 'pending')
  if (error) return { ok: false, error: error.message }

  await clearRequestNotifications(admin, profileId)
  await sendDecisionEmail(admin, {
    decision: 'rejected',
    userId: profileId,
    schoolName: request.schoolName,
    reason: trimmed,
    rejectedAt,
  })

  revalidatePath('/staff')
  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Pending or rejected user withdraws from their school so they can pick
 * another one in onboarding. Clearing rejected_at cancels the scheduled
 * account deletion.
 */
export async function leaveJoinRequest(): Promise<Result> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Not authenticated.' }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('membership_status')
    .eq('id', user.id)
    .single()
  if (!profile) return { ok: false, error: 'Profile not found.' }
  if (profile.membership_status === 'approved') {
    return { ok: false, error: 'You are already a member of your school.' }
  }

  const { error } = await admin
    .from('profiles')
    .update({
      school_id: null,
      membership_status: 'pending',
      requested_at: null,
      rejected_at: null,
      rejection_reason: null,
    })
    .eq('id', user.id)
  if (error) return { ok: false, error: error.message }

  await clearRequestNotifications(admin, user.id)
  return { ok: true }
}

/** Remove the "new request" bell items once a request is decided or withdrawn. */
async function clearRequestNotifications(admin: ReturnType<typeof createAdminClient>, profileId: string) {
  await admin
    .from('notifications')
    .delete()
    .eq('type', 'staff_join_request')
    .contains('data', { profile_id: profileId })
}
