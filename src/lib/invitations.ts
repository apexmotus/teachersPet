import { createAdminClient } from '@/lib/supabase/admin'
import { hashInviteToken } from '@/lib/invite-token'

export type InvitationLookup =
  | { state: 'valid'; userId: string; email: string; name: string; schoolName: string }
  | { state: 'expired' | 'used' | 'invalid' }

/** Resolve a /set-password token. Server-only (service-role client). */
export async function lookupInvitation(token: string | undefined): Promise<InvitationLookup> {
  if (!token || token.length < 20 || token.length > 100) return { state: 'invalid' }

  const admin = createAdminClient()
  const { data: inv } = await admin
    .from('staff_invitations')
    .select('email, user_id, school_id, accepted_at, expires_at')
    .eq('token_hash', hashInviteToken(token))
    .maybeSingle()

  if (!inv || !inv.user_id) return { state: 'invalid' }
  if (inv.accepted_at) return { state: 'used' }
  if (!inv.expires_at || new Date(inv.expires_at) < new Date()) return { state: 'expired' }

  const [{ data: profile }, { data: school }] = await Promise.all([
    admin.from('profiles').select('name').eq('id', inv.user_id).single(),
    admin.from('schools').select('name').eq('id', inv.school_id).single(),
  ])
  return {
    state: 'valid',
    userId: inv.user_id,
    email: inv.email.toLowerCase(),
    name: profile?.name ?? '',
    schoolName: school?.name ?? 'your school',
  }
}
