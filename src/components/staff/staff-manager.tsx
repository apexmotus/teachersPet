'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardContent } from '@/components/ui/card'
import { AddStaffDialog } from './add-staff-dialog'
import { ImportStaffDialog } from './import-staff-dialog'
import { resendInvitation, revokeInvitation } from '@/app/actions/staff'
import { UserPlus, Mail, Trash2, FileUp } from 'lucide-react'
import type { StaffInvitation } from '@/lib/types/database'

const ROLE_LABELS: Record<string, string> = {
  teacher: 'Teacher',
  dh: 'Dept. Head',
  dp: 'Deputy Principal',
  principal: 'Principal',
}

const ROLE_COLORS: Record<string, string> = {
  teacher: 'bg-gray-100 text-gray-700',
  dh: 'bg-blue-100 text-blue-700',
  dp: 'bg-purple-100 text-purple-700',
  principal: 'bg-orange-100 text-orange-700',
}

interface StaffMember {
  id: string
  name: string | null
  surname: string | null
  role: string
  created_at: string
}

type InviteRow = StaffInvitation & {
  profiles: { name: string; surname: string } | null
}

interface Props {
  staffMembers: StaffMember[]
  pendingInvites: InviteRow[]
  /** Principal + DP can add staff and manage invitations; DHs can only view */
  canManage: boolean
}

function inviteStatus(inv: InviteRow): { label: string; className: string } {
  if (inv.accepted_at) return { label: 'Accepted', className: 'bg-green-50 text-green-700' }
  if (!inv.expires_at) return { label: 'Invited', className: 'bg-blue-50 text-blue-700' }
  const msLeft = new Date(inv.expires_at).getTime() - Date.now()
  if (msLeft <= 0) return { label: 'Expired', className: 'bg-red-50 text-red-700' }
  const days = Math.ceil(msLeft / (24 * 60 * 60 * 1000))
  return { label: `Invited · expires in ${days} day${days === 1 ? '' : 's'}`, className: 'bg-blue-50 text-blue-700' }
}

export function StaffManager({ staffMembers, pendingInvites, canManage }: Props) {
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  async function handleResend(id: string, email: string) {
    setBusyId(id)
    setMessage(null)
    const result = await resendInvitation(id)
    setBusyId(null)
    if (!result.ok) setMessage({ tone: 'error', text: result.error })
    else if (!result.emailSent) setMessage({ tone: 'error', text: `New link created, but the email to ${email} could not be sent.` })
    else setMessage({ tone: 'ok', text: `Invitation re-sent to ${email}. The new link is valid for 7 days.` })
  }

  async function handleRevoke(id: string, email: string) {
    if (!window.confirm(`Revoke the invitation for ${email}? Their unused account will be deleted.`)) return
    setBusyId(id)
    setMessage(null)
    const result = await revokeInvitation(id)
    setBusyId(null)
    if (!result.ok) setMessage({ tone: 'error', text: result.error })
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Current staff</h2>
          <p className="text-sm text-gray-500">{staffMembers.length} member{staffMembers.length !== 1 ? 's' : ''}</p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)} className="gap-2">
              <FileUp className="w-4 h-4" /> Import CSV
            </Button>
            <Button onClick={() => setAddOpen(true)} className="gap-2">
              <UserPlus className="w-4 h-4" /> Add staff
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="py-0">
          {staffMembers.length === 0 ? (
            <p className="text-sm text-gray-400 py-6 text-center">No staff members yet.</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {staffMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {m.surname}, {m.name}
                    </p>
                    <p className="text-xs text-gray-400">
                      Joined {new Date(m.created_at).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[m.role] ?? 'bg-gray-100 text-gray-700'}`}>
                    {ROLE_LABELS[m.role] ?? m.role}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {pendingInvites.length > 0 && (
        <>
          <h2 className="text-lg font-semibold text-gray-900">Invitations</h2>
          {message && (
            <p className={`text-sm ${message.tone === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{message.text}</p>
          )}
          <Card>
            <CardContent className="py-0">
              <div className="divide-y divide-gray-50">
                {pendingInvites.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{inv.email}</p>
                      <p className="text-xs text-gray-400">
                        {inv.accepted_at
                          ? `Accepted ${new Date(inv.accepted_at).toLocaleDateString('en-ZA')}`
                          : `Invited by ${inv.profiles?.surname ?? ''}, ${inv.profiles?.name ?? ''} · ${new Date(inv.created_at).toLocaleDateString('en-ZA')}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[inv.role] ?? 'bg-gray-100 text-gray-700'}`}>
                        {ROLE_LABELS[inv.role] ?? inv.role}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${inviteStatus(inv).className}`}>
                        {inviteStatus(inv).label}
                      </span>
                      {!inv.accepted_at && canManage && (
                        <>
                          <button
                            onClick={() => handleResend(inv.id, inv.email)}
                            disabled={busyId === inv.id}
                            className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
                            title="Re-send invitation"
                          >
                            {busyId === inv.id ? <Spinner className="text-xs" /> : <Mail className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => handleRevoke(inv.id, inv.email)}
                            disabled={busyId === inv.id}
                            className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors"
                            title="Revoke invitation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {canManage && (
        <>
          <AddStaffDialog open={addOpen} onClose={() => setAddOpen(false)} />
          <ImportStaffDialog open={importOpen} onClose={() => setImportOpen(false)} />
        </>
      )}
    </div>
  )
}
