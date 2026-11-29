'use client'

import { useState } from 'react'
import Link from 'next/link'
import { acceptInvitation } from '@/app/actions/invitations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface Props {
  token: string
  email: string
  name: string
  schoolName: string
}

export function SetPasswordForm({ token, email, name, schoolName }: Props) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [error, setError]       = useState<string | null>(null)
  const [loading, setLoading]   = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError('The passwords do not match.')
      return
    }
    setLoading(true)
    const result = await acceptInvitation(token, password)
    if (!result.ok) {
      setError(result.error)
      setLoading(false)
      return
    }
    // Full load so the new session cookies are used; onboarding shows the
    // prefilled profile for review, then continues to the dashboard
    window.location.href = '/onboarding'
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {name ? `Welcome, ${name}` : 'Welcome'}
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          You&apos;ve been added to <strong className="text-gray-700">{schoolName}</strong>. Create a password to
          finish setting up your account.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="space-y-2">
        <Label htmlFor="email">Email address</Label>
        <Input id="email" value={email} disabled className="bg-gray-50 text-gray-500" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password"
          value={password} onChange={(e) => setPassword(e.target.value)}
        />
        <p className="text-xs text-gray-400">At least 8 characters.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">Confirm password</Label>
        <Input
          id="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password"
          value={confirm} onChange={(e) => setConfirm(e.target.value)}
        />
      </div>

      <Button type="submit" className="w-full" loading={loading}>
        {loading ? 'Creating password…' : 'Create password'}
      </Button>

      <p className="text-xs text-center text-gray-500">
        By continuing you agree to our{' '}
        <Link href="/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link>.
      </p>
    </form>
  )
}
