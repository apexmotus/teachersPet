import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { StaffManager } from '@/components/staff/staff-manager'
import { PendingRequests, type PendingRequest } from '@/components/staff/pending-requests'
import { SCHOOL_ADMIN_ROLES } from '@/lib/membership'
import type { StaffInvitation } from '@/lib/types/database'

type InviteRow = StaffInvitation & {
  profiles: { name: string; surname: string } | null
}

export default async function StaffPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('school_id, role')
    .eq('id', user.id)
    .single()

  if (!profile?.school_id) redirect('/login')
  if (!['dh', 'dp', 'principal'].includes(profile.role)) redirect('/dashboard')

  const schoolId = profile.school_id
  const canApprove = SCHOOL_ADMIN_ROLES.includes(profile.role)

  const [{ data: staffMembers }, { data: rawInvites }, { data: pendingProfiles }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, name, surname, role, created_at')
      .eq('school_id', schoolId)
      .eq('membership_status', 'approved')
      .order('surname'),
    supabase
      .from('staff_invitations')
      .select('*, profiles!invited_by(name, surname)')
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false }),
    canApprove
      ? supabase
          .from('profiles')
          .select('id, name, surname, role, id_number, phone, requested_at')
          .eq('school_id', schoolId)
          .eq('membership_status', 'pending')
          .order('requested_at', { ascending: true })
      : Promise.resolve({ data: [] }),
  ])

  const pendingInvites = (rawInvites ?? []) as InviteRow[]

  // Emails live in auth.users — fetch just for the (small) approval queue
  let requests: PendingRequest[] = []
  if (pendingProfiles?.length) {
    const admin = createAdminClient()
    requests = await Promise.all(
      pendingProfiles.map(async (p) => {
        const { data } = await admin.auth.admin.getUserById(p.id)
        return { ...p, email: data.user?.email ?? null }
      }),
    )
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Staff</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your school staff and add new members</p>
      </div>
      {canApprove && requests.length > 0 && <PendingRequests requests={requests} />}
      <StaffManager staffMembers={staffMembers ?? []} pendingInvites={pendingInvites} canManage={canApprove} />
    </div>
  )
}
