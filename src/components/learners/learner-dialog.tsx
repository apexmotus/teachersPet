'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { createLearner, updateLearner } from '@/app/actions/learners'
import { EMPTY_LEARNER, GENDER_LABELS, HOME_LANGUAGES, dobFromSAId, type LearnerInput } from '@/lib/learners'
import type { Learner, Class, Gender } from '@/lib/types/database'

interface Props {
  open: boolean
  onClose: () => void
  classes: Pick<Class, 'id' | 'name' | 'grade'>[]
  learner?: Learner | null
}

type Nationality = 'SA' | 'other'
type Fields = LearnerInput & { class_id: string; nationality: Nationality }

const EMPTY: Fields = { ...EMPTY_LEARNER, class_id: '', nationality: 'SA' }

export function LearnerDialog({ open, onClose, classes, learner }: Props) {
  const [fields, setFields] = useState<Fields>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset the form while rendering whenever the dialog opens or switches learner
  const formKey = open ? (learner?.id ?? 'new') : null
  const [shownKey, setShownKey] = useState<string | null>(null)
  if (formKey !== shownKey) {
    setShownKey(formKey)
    if (!formKey) {
      // closed: nothing to reset
    } else if (learner) {
      const hasSAId = !!learner.id_number && /^\d{13}$/.test(learner.id_number)
      setFields({
        name: learner.name,
        surname: learner.surname,
        class_id: learner.class_id,
        nationality: hasSAId ? 'SA' : 'other',
        id_number: learner.id_number ?? '',
        date_of_birth: learner.date_of_birth ?? '',
        gender: learner.gender ?? '',
        home_language: learner.home_language ?? '',
        parent_name: learner.parent_name ?? '',
        parent_contact: learner.parent_contact ?? '',
        parent_email: learner.parent_email ?? '',
      })
    } else {
      setFields({ ...EMPTY, class_id: classes[0]?.id ?? '' })
    }
    if (formKey) setError(null)
  }

  function set<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((prev) => ({ ...prev, [key]: value }))
    setError(null)
  }

  function handleIdNumberChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 13)
    const derivedDob = dobFromSAId(digits)
    setFields((prev) => ({
      ...prev,
      id_number: digits,
      date_of_birth: derivedDob || prev.date_of_birth,
    }))
    setError(null)
  }

  function handleNationalityChange(nat: Nationality) {
    setFields((prev) => ({
      ...prev,
      nationality: nat,
      id_number: '',
      date_of_birth: '',
    }))
    setError(null)
  }

  const selectedClass = classes.find((c) => c.id === fields.class_id)
  const isSA = fields.nationality === 'SA'

  async function handleSave() {
    setSaving(true)
    setError(null)
    const payload = {
      name: fields.name,
      surname: fields.surname,
      class_id: fields.class_id,
      id_number: isSA ? fields.id_number : '',
      date_of_birth: fields.date_of_birth,
      gender: fields.gender,
      home_language: fields.home_language,
      parent_name: fields.parent_name,
      parent_contact: fields.parent_contact,
      parent_email: fields.parent_email,
    }
    const result = learner
      ? await updateLearner(learner.id, payload)
      : await createLearner(payload)

    setSaving(false)
    if (!result.ok) { setError(result.error); return }
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{learner ? 'Edit learner' : 'Add learner'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Name + Surname */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="name">Name *</Label>
              <Input id="name" value={fields.name} onChange={(e) => set('name', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="surname">Surname *</Label>
              <Input id="surname" value={fields.surname} onChange={(e) => set('surname', e.target.value)} />
            </div>
          </div>

          {/* Class */}
          <div className="space-y-1.5">
            <Label>Class *</Label>
            <Select value={fields.class_id} onValueChange={(v) => set('class_id', v ?? '')}>
              <SelectTrigger>
                <span className="flex-1 text-left text-sm truncate">
                  {selectedClass ? `${selectedClass.name} — Gr ${selectedClass.grade}` : 'Select class'}
                </span>
              </SelectTrigger>
              <SelectContent>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} — Gr {c.grade}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Gender + home language */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <Select value={fields.gender} onValueChange={(v) => set('gender', (v ?? '') as Gender | '')}>
                <SelectTrigger>
                  <span className="flex-1 text-left text-sm">
                    {fields.gender ? GENDER_LABELS[fields.gender] : <span className="text-gray-400">Not set</span>}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(GENDER_LABELS) as [Gender, string][]).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="home_language">Home language</Label>
              <Input
                id="home_language"
                list="home-languages"
                value={fields.home_language}
                onChange={(e) => set('home_language', e.target.value)}
              />
              <datalist id="home-languages">
                {HOME_LANGUAGES.map((l) => <option key={l} value={l} />)}
              </datalist>
            </div>
          </div>

          {/* Nationality toggle */}
          <div className="space-y-1.5">
            <Label>Nationality</Label>
            <div className="flex gap-2">
              {(['SA', 'other'] as Nationality[]).map((nat) => (
                <button
                  key={nat}
                  type="button"
                  onClick={() => handleNationalityChange(nat)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                    fields.nationality === nat
                      ? 'bg-primary text-white border-primary'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300 bg-white'
                  }`}
                >
                  {nat === 'SA' ? 'South African' : 'Other'}
                </button>
              ))}
            </div>
          </div>

          {/* SA: ID number → auto-fills DOB */}
          {isSA ? (
            <div className="space-y-1.5">
              <Label htmlFor="id_number">SA ID number</Label>
              <Input
                id="id_number"
                placeholder="13 digits"
                inputMode="numeric"
                value={fields.id_number}
                onChange={(e) => handleIdNumberChange(e.target.value)}
                maxLength={13}
              />
              {fields.date_of_birth && (
                <p className="text-xs text-gray-500">
                  Date of birth: {new Date(fields.date_of_birth + 'T00:00:00').toLocaleDateString('en-ZA', {
                    day: 'numeric', month: 'long', year: 'numeric',
                  })}
                </p>
              )}
            </div>
          ) : (
            /* Non-SA: manual DOB */
            <div className="space-y-1.5">
              <Label htmlFor="dob">Date of birth</Label>
              <Input
                id="dob"
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={fields.date_of_birth}
                onChange={(e) => set('date_of_birth', e.target.value)}
              />
            </div>
          )}

          {/* Parent / guardian */}
          <div className="space-y-3 rounded-lg border border-gray-100 bg-gray-50/60 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Parent / guardian</p>
            <div className="space-y-1.5">
              <Label htmlFor="parent_name">Name</Label>
              <Input id="parent_name" value={fields.parent_name} onChange={(e) => set('parent_name', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="parent_contact">Phone</Label>
                <Input
                  id="parent_contact"
                  type="tel"
                  inputMode="tel"
                  placeholder="082 000 0000"
                  value={fields.parent_contact}
                  onChange={(e) => set('parent_contact', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="parent_email">Email</Label>
                <Input
                  id="parent_email"
                  type="email"
                  value={fields.parent_email}
                  onChange={(e) => set('parent_email', e.target.value)}
                />
              </div>
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button loading={saving} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : learner ? 'Save changes' : 'Add learner'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
