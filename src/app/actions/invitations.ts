'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { lookupInvitation } from '@/lib/invitations'

type Result = { ok: true } | { ok: false; error: string }

const EXPIRED: Record<'expired' | 'used' | 'invalid', string> = {
  expired: 'This link has expired. Ask your school admin to re-send your invitation.',
  used: 'This link has already been used. Sign in with your email and password.',
  invalid: 'This link is not valid. Ask your school admin to re-send your invitation.',
}

/** /set-password: set the invitee's password, confirm their email, sign them in. */
export async function acceptInvitation(token: string, password: string): Promise<Result> {
  if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' }
  if (password.length > 72) return { ok: false, error: 'Password must be 72 characters or fewer.' }

  const invite = await lookupInvitation(token)
  if (invite.state !== 'valid') return { ok: false, error: EXPIRED[invite.state] }

  const admin = createAdminClient()
  const { error: updateErr } = await admin.auth.admin.updateUserById(invite.userId, {
    password,
    email_confirm: true,
  })
  if (updateErr) return { ok: false, error: updateErr.message }

  // Single use: clear the token as the invitation is accepted
  await admin
    .from('staff_invitations')
    .update({ accepted_at: new Date().toISOString(), token_hash: null })
    .eq('user_id', invite.userId)
    .is('accepted_at', null)

  // Sign in on this browser (sets the session cookies)
  const supabase = await createClient()
  const { error: signInErr } = await supabase.auth.signInWithPassword({ email: invite.email, password })
  if (signInErr) {
    return { ok: false, error: 'Your password was saved, but signing in failed. Please sign in with your email and password.' }
  }
  return { ok: true }
}
