'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { findSchool, submitJoinRequest } from '@/lib/membership'
import type { MembershipStatus, Role, SchoolSearchResult } from '@/lib/types/database'

export type OnboardingPayload = {
  // Profile
  name: string
  surname: string
  phone: string
  idNumber: string
  role: Role
  // School
  schoolAction: 'join' | 'create' | 'skip'
  joinCode?: string
  schoolId?: string        // picked from the school directory
  schoolName?: string
  schoolAddress?: string
  emisNumber?: string
}

export type OnboardingResult =
  | { ok: true; joinCode: string; status: MembershipStatus }
  | { ok: false; error: string }

const ROLES: Role[] = ['teacher', 'dh', 'dp', 'principal']

export async function completeOnboarding(payload: OnboardingPayload): Promise<OnboardingResult> {
  // Verify the caller is authenticated
  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { ok: false, error: 'Not authenticated. Please sign in again.' }

  if (!payload.name?.trim() || !payload.surname?.trim()) {
    return { ok: false, error: 'Please enter your first name and surname.' }
  }

  // All writes go through the admin client so RLS is not a blocker
  const admin = createAdminClient()

  const { data: existingProfile } = await admin
    .from('profiles')
    .select('school_id, role, membership_status')
    .eq('id', user.id)
    .single()
  if (!existingProfile) return { ok: false, error: 'Profile not found. Please sign in again.' }

  const personal = {
    name: payload.name.trim(),
    surname: payload.surname.trim(),
    phone: payload.phone || null,
    id_number: payload.idNumber || null,
  }

  // Invited users already have an approved school membership — profile only
  if (payload.schoolAction === 'skip') {
    if (!existingProfile.school_id || existingProfile.membership_status !== 'approved') {
      return { ok: false, error: 'No school assigned. Please contact your school administrator.' }
    }
    const { error: profileErr } = await admin
      .from('profiles')
      .update({ ...personal, onboarding_complete: true })
      .eq('id', user.id)
    if (profileErr) return { ok: false, error: profileErr.message }
    return { ok: true, joinCode: '', status: 'approved' }
  }

  // An approved member can't move themselves to another school
  if (existingProfile.school_id && existingProfile.membership_status === 'approved') {
    return { ok: false, error: 'You are already a member of a school.' }
  }

  const role = ROLES.includes(payload.role) ? payload.role : 'teacher'

  if (payload.schoolAction === 'create') {
    if (!payload.schoolName?.trim()) return { ok: false, error: 'Please enter the school name.' }

    const joinCode = Math.random().toString(36).substring(2, 8).toUpperCase()
    const { data: school, error: schoolErr } = await admin
      .from('schools')
      .insert({
        name: payload.schoolName.trim(),
        address: payload.schoolAddress || null,
        emis_number: payload.emisNumber || null,
        join_code: joinCode,
      })
      .select('id')
      .single()

    if (schoolErr || !school) {
      return { ok: false, error: schoolErr?.message ?? 'Failed to create school.' }
    }

    // Whoever registers the school is its first member — no one else could approve them
    const now = new Date().toISOString()
    const { error: profileErr } = await admin
      .from('profiles')
      .update({
        ...personal,
        role,
        school_id: school.id,
        membership_status: 'approved',
        approved_at: now,
        rejected_at: null,
        rejection_reason: null,
        onboarding_complete: true,
      })
      .eq('id', user.id)
    if (profileErr) return { ok: false, error: profileErr.message }

    return { ok: true, joinCode, status: 'approved' }
  }

  // Join an existing school (code or directory) — waits for approval
  const school = await findSchool(admin, { schoolId: payload.schoolId, joinCode: payload.joinCode })
  if (!school) {
    return {
      ok: false,
      error: payload.schoolId
        ? 'That school could not be found. Please search again.'
        : 'School not found. Double-check the join code.',
    }
  }

  const { error: profileErr } = await admin
    .from('profiles')
    .update({ ...personal, role, onboarding_complete: true })
    .eq('id', user.id)
  if (profileErr) return { ok: false, error: profileErr.message }

  const request = await submitJoinRequest(admin, user.id, school)
  if (!request.ok) return request

  return { ok: true, joinCode: '', status: 'pending' }
}

/** School directory search for the join step. Never returns join codes. */
export async function searchSchools(q: string): Promise<SchoolSearchResult[]> {
  const term = q.trim()
  if (term.length < 2) return []

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  // search_schools is a SECURITY DEFINER RPC (migration 003). The generated
  // Database type leaves Functions empty, so the call is typed by hand.
  const rpc = supabase.rpc as unknown as (
    fn: 'search_schools',
    args: { q: string },
  ) => PromiseLike<{ data: SchoolSearchResult[] | null; error: { message: string } | null }>
  const { data, error } = await rpc.call(supabase, 'search_schools', { q: term })
  if (error) {
    console.error('[onboarding] school search failed', error.message)
    return []
  }
  return data ?? []
}
