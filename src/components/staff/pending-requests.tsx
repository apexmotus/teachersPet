'use client'

import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { approveMember, rejectMember } from '@/app/actions/membership'
import type { Role } from '@/lib/types/database'

export interface PendingRequest {
  id: string
  name: string
  surname: string
  role: Role
  email: string | null
  id_number: string | null
  phone: string | null
  requested_at: string | null
}

const ROLE_LABELS: Record<Role, string> = {
  teacher: 'Teacher',
  dh: 'Dept. Head',
  dp: 'Deputy Principal',
  principal: 'Principal',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function PendingRequests({ requests }: { requests: PendingRequest[] }) {
  const [busy, setBusy] = useState<{ id: string; action: 'approve' | 'reject' } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<PendingRequest | null>(null)
  const [reason, setReason] = useState('')

  async function handleApprove(id: string) {
    setBusy({ id, action: 'approve' })
    setError(null)
    const result = await approveMember(id)
    setBusy(null)
    if (!result.ok) setError(result.error)
  }

  async function handleReject() {
    if (!rejectTarget) return
    setBusy({ id: rejectTarget.id, action: 'reject' })
    setError(null)
    const result = await rejectMember(rejectTarget.id, reason)
    setBusy(null)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setRejectTarget(null)
    setReason('')
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold text-gray-900">Pending approval</h2>
        <span className="min-w-6 h-6 px-2 rounded-full bg-amber-100 text-amber-700 text-xs font-semibold flex items-center justify-center">
          {requests.length}
        </span>
      </div>
      <p className="text-sm text-gray-500">
        These people asked to join your school. They can&apos;t see any school information until approved.
      </p>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <Card className="ring-amber-200">
        <CardContent className="py-0">
          <div className="divide-y divide-gray-100">
            {requests.map((r) => (
              <div key={r.id} className="flex flex-col sm:flex-row sm:items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {r.surname}, {r.name}
                    <span className="ml-2 text-xs font-normal text-gray-500">wants to join as {ROLE_LABELS[r.role]}</span>
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {[r.email, r.phone, r.id_number && `ID ${r.id_number}`].filter(Boolean).join(' · ')}
                  </p>
                  {r.requested_at && (
                    <p className="text-xs text-gray-400">Requested {formatDate(r.requested_at)}</p>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    disabled={!!busy}
                    onClick={() => { setRejectTarget(r); setError(null) }}
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    className="gap-1"
                    disabled={!!busy}
                    loading={busy?.id === r.id && busy.action === 'approve'}
                    onClick={() => handleApprove(r.id)}
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!rejectTarget} onOpenChange={(open) => { if (!open && !busy) { setRejectTarget(null); setReason('') } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject {rejectTarget?.name} {rejectTarget?.surname}?</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <p className="text-sm text-gray-600">
              They&apos;ll be emailed that their request was declined. Their account is deleted after 5 days unless
              they choose a different school.
            </p>
            <Label htmlFor="reason">Reason <span className="text-gray-400">(optional, shared with them)</span></Label>
            <Textarea
              id="reason"
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. We couldn't match you to our staff list."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={!!busy} onClick={() => { setRejectTarget(null); setReason('') }}>
              Cancel
            </Button>
            <Button variant="destructive" loading={busy?.action === 'reject'} onClick={handleReject}>
              {busy?.action === 'reject' ? 'Rejecting…' : 'Reject request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
