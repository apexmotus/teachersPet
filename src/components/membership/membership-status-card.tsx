'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { leaveJoinRequest } from '@/app/actions/membership'
import type { MembershipStatus } from '@/lib/types/database'

interface Props {
  status: MembershipStatus
  schoolName: string
  requestedOn: string | null
  rejectionReason: string | null
  deleteOn: string | null
}

export function MembershipStatusCard({ status, schoolName, requestedOn, rejectionReason, deleteOn }: Props) {
  const router = useRouter()
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rejected = status === 'rejected'

  async function handleLeave() {
    setLeaving(true)
    setError(null)
    const result = await leaveJoinRequest()
    if (!result.ok) {
      setError(result.error)
      setLeaving(false)
      return
    }
    router.push('/onboarding')
  }

  return (
    <Card className={rejected ? 'ring-red-200' : 'ring-amber-200'}>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${rejected ? 'bg-red-50' : 'bg-amber-50'}`}>
            {rejected
              ? <XCircle className="w-5 h-5 text-red-600" />
              : <Clock className="w-5 h-5 text-amber-600" />}
          </div>
          <div className="space-y-1">
            <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${rejected ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
              {rejected ? 'Rejected' : 'Pending Approval'}
            </span>
            {rejected ? (
              <p className="text-sm text-gray-700">
                Your request to join <strong>{schoolName}</strong> was declined.
              </p>
            ) : (
              <p className="text-sm text-gray-700">
                Your request to join <strong>{schoolName}</strong> is waiting for the principal or a deputy
                principal to approve it{requestedOn ? ` (sent ${requestedOn})` : ''}. You&apos;ll get an email as soon
                as they decide.
              </p>
            )}
          </div>
        </div>

        {rejected && rejectionReason && (
          <div className="rounded-lg bg-gray-50 border-l-4 border-gray-300 px-4 py-3 text-sm text-gray-700">
            {rejectionReason}
          </div>
        )}

        {rejected && deleteOn && (
          <p className="text-sm text-red-700">
            This account will be deleted on <strong>{deleteOn}</strong> unless you choose a different school.
          </p>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button variant={rejected ? 'default' : 'outline'} onClick={handleLeave} loading={leaving}>
            {rejected ? 'Choose a different school' : 'Cancel request & choose another school'}
          </Button>
          {!rejected && (
            <p className="text-xs text-gray-500">Until then you can only update your profile.</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
