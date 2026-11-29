import { createHash, randomBytes } from 'node:crypto'
import { INVITE_VALID_DAYS } from '@/lib/staff'

// "Create your password" links (spec 6.3). Only the SHA-256 hash is stored,
// so a database leak doesn't expose usable links.

export function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function createInviteToken(): { token: string; hash: string; expiresAt: string } {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + INVITE_VALID_DAYS * 24 * 60 * 60 * 1000).toISOString()
  return { token, hash: hashInviteToken(token), expiresAt }
}
