'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { addStaffMember } from '@/app/actions/staff'
import { INVITE_VALID_DAYS, STAFF_ROLE_LABELS, validateStaffInput, type StaffInput } from '@/lib/staff'
import type { Role } from '@/lib/types/database'

interface Props {
  open: boolean
  onClose: () => void
}

const EMPTY: StaffInput = { name: '', surname: '', email: '', role: 'teacher', phone: '', idNumber: '' }

export function AddStaffDialog({ open, onClose }: Props) {
  const [fields, setFields] = useState<StaffInput>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState<{ name: string; email: string; emailSent: boolean } | null>(null)

  function set<K extends keyof StaffInput>(key: K, value: StaffInput[K]) {
    setFields((f) => ({ ...f, [key]: value }))
    setError(null)
  }

  async function handleAdd() {
    const problems = validateStaffInput(fields)
    if (problems.length) {
      setError(problems.join('. ') + '.')
      return
    }
    setSaving(true)
    setError(null)
    const result = await addStaffMember(fields)
    setSaving(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setAdded({ name: `${fields.name} ${fields.surname}`, email: fields.email.trim(), emailSent: result.emailSent })
  }

  function handleClose() {
    setFields(EMPTY)
    setError(null)
    setAdded(null)
    onClose()
  }

  function addAnother() {
    setFields(EMPTY)
    setAdded(null)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !saving && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add staff member</DialogTitle>
        </DialogHeader>

        {added ? (
          <div className="py-4 text-center space-y-1">
            <p className="text-sm text-green-600 font-medium">{added.name} has been added.</p>
            {added.emailSent ? (
              <p className="text-xs text-gray-500">
                We emailed {added.email} a link to create their password. It&apos;s valid for {INVITE_VALID_DAYS} days.
              </p>
            ) : (
              <p className="text-xs text-amber-700">
                The invitation email could not be sent. Use &ldquo;Re-send&rdquo; in the invitations list to try again.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="staff-name">First name <span className="text-red-500">*</span></Label>
                <Input id="staff-name" value={fields.name} onChange={(e) => set('name', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-surname">Surname <span className="text-red-500">*</span></Label>
                <Input id="staff-surname" value={fields.surname} onChange={(e) => set('surname', e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-email">Email address <span className="text-red-500">*</span></Label>
              <Input
                id="staff-email" type="email" placeholder="teacher@school.co.za"
                value={fields.email} onChange={(e) => set('email', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role <span className="text-red-500">*</span></Label>
              <Select value={fields.role} onValueChange={(v) => set('role', (v ?? 'teacher') as Role)}>
                <SelectTrigger>
                  <span className="flex-1 text-left text-sm">{STAFF_ROLE_LABELS[fields.role]}</span>
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(STAFF_ROLE_LABELS) as [Role, string][]).map(([val, label]) => (
                    <SelectItem key={val} value={val}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="staff-phone">Phone</Label>
                <Input
                  id="staff-phone" type="tel" inputMode="tel" placeholder="082 000 0000"
                  value={fields.phone} onChange={(e) => set('phone', e.target.value.replace(/[^\d\s+()-]/g, ''))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-id">SA ID number</Label>
                <Input
                  id="staff-id" inputMode="numeric" maxLength={13} placeholder="8001015009087"
                  value={fields.idNumber} onChange={(e) => set('idNumber', e.target.value.replace(/\D/g, ''))}
                />
              </div>
            </div>
            <p className="text-xs text-gray-500">
              They&apos;ll get an email with a link to create their password, then review these details.
            </p>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        )}

        <DialogFooter>
          {added ? (
            <>
              <Button variant="outline" onClick={addAnother}>Add another</Button>
              <Button onClick={handleClose}>Done</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose} disabled={saving}>Cancel</Button>
              <Button onClick={handleAdd} loading={saving}>
                {saving ? 'Adding…' : 'Add & send invite'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
