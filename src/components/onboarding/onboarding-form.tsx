'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { completeOnboarding } from '@/app/actions/onboarding'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  EMPTY_SCHOOL_PICK, SchoolPicker, isSchoolPickComplete, schoolPickPayload, type SchoolPick,
} from '@/components/onboarding/school-picker'
import { Logo } from '@/components/brand/logo'
import type { Profile, Role } from '@/lib/types/database'

const ROLES: { value: Role; label: string }[] = [
  { value: 'teacher',   label: 'Teacher' },
  { value: 'dh',        label: 'Departmental Head (DH)' },
  { value: 'dp',        label: 'Deputy Principal (DP)' },
  { value: 'principal', label: 'Principal' },
]

type Step = 'profile' | 'school'

export function OnboardingForm({ profile, hasSchool }: { profile: Profile; hasSchool: boolean }) {
  const router = useRouter()
  const STEPS: Step[] = hasSchool ? ['profile'] : ['profile', 'school']
  const [step, setStep]     = useState<Step>(profile.name && !hasSchool ? 'school' : 'profile')
  const [error, setError]   = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Profile fields — pre-filled from existing data
  const [name, setName]         = useState(profile.name ?? '')
  const [surname, setSurname]   = useState(profile.surname ?? '')
  const [phone, setPhone]       = useState(profile.phone ?? '')
  const [idNumber, setIdNumber] = useState(profile.id_number ?? '')
  const [role, setRole]         = useState<Role>(profile.role ?? 'teacher')

  // School fields
  const [schoolAction, setSchoolAction] = useState<'join' | 'create'>('join')
  const [schoolPick, setSchoolPick]     = useState<SchoolPick>(EMPTY_SCHOOL_PICK)
  const [schoolName, setSchoolName]     = useState('')
  const [schoolAddress, setSchoolAddress] = useState('')
  const [emisNumber, setEmisNumber]     = useState('')

  const stepIndex = STEPS.indexOf(step)

  async function handleProfileStep(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (hasSchool) {
      // Invited user — skip school step
      setLoading(true)
      const result = await completeOnboarding({
        name, surname, phone, idNumber, role,
        schoolAction: 'skip',
      })
      setLoading(false)
      if (!result.ok) { setError(result.error); return }
      window.location.href = '/dashboard'
    } else {
      setStep('school')
    }
  }

  async function handleSchoolStep(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (schoolAction === 'join' && !isSchoolPickComplete(schoolPick)) {
      setError('Choose your school from the search results, or enter its join code.')
      setLoading(false)
      return
    }

    const result = await completeOnboarding({
      name, surname, phone, idNumber, role,
      schoolAction,
      ...(schoolAction === 'join' ? schoolPickPayload(schoolPick) : {}),
      schoolName,
      schoolAddress,
      emisNumber,
    })

    if (!result.ok) {
      setError(result.error)
      setLoading(false)
      return
    }

    window.location.href = result.status === 'pending' ? '/pending' : '/dashboard'
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0F1F3D] to-[#1a3a6b] p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Logo priority className="h-20 mx-auto mb-2" />
          <p className="text-sm text-white/60">
            {hasSchool
              ? 'You\'ve been added by your school — check your details'
              : 'Let\'s finish setting up your account'}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8 space-y-5">
          {/* Progress */}
          <div>
            <div className="flex gap-1">
              {STEPS.map((s, i) => (
                <div
                  key={s}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    stepIndex >= i ? 'bg-primary' : 'bg-gray-200'
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-2">Step {stepIndex + 1} of {STEPS.length}</p>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* ── Step 1: Profile ── */}
          {step === 'profile' && (
            <form onSubmit={handleProfileStep} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {hasSchool ? 'Review your details' : 'Tell us about yourself'}
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  {hasSchool
                    ? 'Your school filled these in. Correct anything that is wrong.'
                    : 'This personalises your experience.'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="name">First name</Label>
                  <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Thabo" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="surname">Surname</Label>
                  <Input id="surname" required value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Mokoena" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone number</Label>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d\s+()-]/g, ''))}
                  placeholder="082 000 0000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="idNumber">ID number <span className="text-gray-400">(optional)</span></Label>
                <Input
                  id="idNumber"
                  inputMode="numeric"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="8001015009087"
                  maxLength={13}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">I am a</Label>
                {hasSchool ? (
                  // Set by the principal who added them
                  <Input id="role" value={ROLES.find((r) => r.value === role)?.label ?? role} disabled className="bg-gray-50 text-gray-500" />
                ) : (
                  <select
                    id="role" value={role} onChange={(e) => setRole(e.target.value as Role)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                )}
              </div>
              <Button loading={loading} type="submit" className="w-full" disabled={loading}>
                {loading ? 'Setting up…' : hasSchool ? 'Finish setup' : 'Continue'}
              </Button>
            </form>
          )}

          {/* ── Step 2: School ── */}
          {step === 'school' && (
            <form onSubmit={handleSchoolStep} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Connect to your school</h2>
                <p className="text-sm text-gray-500 mt-1">Join an existing school or register a new one.</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['join', 'create'] as const).map((action) => (
                  <button
                    key={action}
                    type="button"
                    onClick={() => setSchoolAction(action)}
                    className={`py-2 px-3 rounded-lg border text-sm font-medium transition-colors ${
                      schoolAction === action
                        ? 'bg-primary text-white border-primary'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {action === 'join' ? 'Join a school' : 'Register a school'}
                  </button>
                ))}
              </div>

              {schoolAction === 'join' ? (
                <SchoolPicker value={schoolPick} onChange={setSchoolPick} />
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="schoolName">School name</Label>
                    <Input id="schoolName" required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="Mponya Institute of Excellence" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="schoolAddress">Address</Label>
                    <Input id="schoolAddress" value={schoolAddress} onChange={(e) => setSchoolAddress(e.target.value)} placeholder="187 Mollo Ave, Mahikeng, 2745" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="emisNumber">EMIS number <span className="text-gray-400">(optional)</span></Label>
                    <Input
                      id="emisNumber"
                      inputMode="numeric"
                      value={emisNumber}
                      onChange={(e) => setEmisNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="700123456"
                    />
                  </div>
                </>
              )}

              <div className="flex gap-2">
                {!profile.name && (
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setStep('profile')}>
                    Back
                  </Button>
                )}
                <Button loading={loading} type="submit" className="flex-1" disabled={loading}>
                  {loading ? 'Setting up…' : 'Finish setup'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
