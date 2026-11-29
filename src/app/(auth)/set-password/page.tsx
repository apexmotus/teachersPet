import type { Metadata } from 'next'
import Link from 'next/link'
import { lookupInvitation } from '@/lib/invitations'
import { SetPasswordForm } from '@/components/auth/set-password-form'

export const metadata: Metadata = {
  title: 'Create your password',
  robots: { index: false, follow: false },
}

const MESSAGES = {
  expired: {
    title: 'This link has expired',
    body: 'Password links are valid for 7 days. Ask your principal or deputy principal to re-send your invitation from the Staff page.',
  },
  used: {
    title: 'Link already used',
    body: 'You have already created your password. Sign in with your email address and password.',
  },
  invalid: {
    title: 'Link not valid',
    body: 'This link is incomplete or has been replaced by a newer one. Use the most recent invitation email, or ask your school to re-send it.',
  },
}

export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  const invite = await lookupInvitation(token)

  if (invite.state !== 'valid') {
    const msg = MESSAGES[invite.state]
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-gray-900">{msg.title}</h1>
        <p className="text-sm text-gray-600">{msg.body}</p>
        <Link href="/login" className="inline-block text-sm font-medium text-primary hover:underline">
          Go to sign in
        </Link>
      </div>
    )
  }

  return (
    <SetPasswordForm
      token={token!}
      email={invite.email}
      name={invite.name}
      schoolName={invite.schoolName}
    />
  )
}
