import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { Logo } from '@/components/brand/logo'
import { ProfileForm } from '@/components/profile/profile-form'
import { MembershipStatusCard } from '@/components/membership/membership-status-card'
import { SignOutButton } from '@/components/membership/sign-out-button'
import { deletionDate, formatDate } from '@/lib/membership'

export const metadata: Metadata = {
  title: 'Approval status',
  robots: { index: false, follow: false },
}

export default async function PendingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')
  if (!profile.onboarding_complete || !profile.school_id) redirect('/onboarding')
  if (profile.membership_status === 'approved') redirect('/dashboard')

  // Not a member yet, so RLS hides the school — read just its name server-side
  const { data: school } = await createAdminClient()
    .from('schools')
    .select('name')
    .eq('id', profile.school_id)
    .single()

  const schoolName = school?.name ?? 'your school'

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-sidebar">
        <div className="max-w-2xl mx-auto px-6 h-16 flex items-center justify-between">
          <Logo className="h-10" priority />
          <SignOutButton />
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-6 space-y-6">
        <MembershipStatusCard
          status={profile.membership_status}
          schoolName={schoolName}
          requestedOn={profile.requested_at ? formatDate(profile.requested_at) : null}
          rejectionReason={profile.rejection_reason}
          deleteOn={profile.rejected_at ? formatDate(deletionDate(profile.rejected_at)) : null}
        />
        <ProfileForm profile={profile} school={null} email={user.email ?? ''} />
      </main>
    </div>
  )
}
