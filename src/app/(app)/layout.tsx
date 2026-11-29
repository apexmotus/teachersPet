import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/layout/app-shell'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const [{ data: profile }, { count: unreadCount }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .is('read_at', null),
  ])

  if (!profile) redirect('/login')

  if (!profile.onboarding_complete || !profile.school_id) {
    redirect('/onboarding')
  }

  // Pending / rejected members only get the status + profile page
  if (profile.membership_status !== 'approved') {
    redirect('/pending')
  }

  // Approval queue badge on the Staff link (Principal + DP only)
  let pendingApprovals = 0
  if (profile.role === 'principal' || profile.role === 'dp') {
    const { count } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('school_id', profile.school_id)
      .eq('membership_status', 'pending')
    pendingApprovals = count ?? 0
  }

  return (
    <AppShell profile={profile} unreadCount={unreadCount ?? 0} pendingApprovals={pendingApprovals}>
      {children}
    </AppShell>
  )
}
