'use client'

import { useRef, useState } from 'react'
import { Search, School as SchoolIcon, Check } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { searchSchools } from '@/app/actions/onboarding'
import type { SchoolSearchResult } from '@/lib/types/database'

export type SchoolPick =
  | { mode: 'code'; joinCode: string }
  | { mode: 'directory'; school: SchoolSearchResult | null }

export const EMPTY_SCHOOL_PICK: SchoolPick = { mode: 'code', joinCode: '' }

/** What completeOnboarding needs from the pick. */
export function schoolPickPayload(pick: SchoolPick): { joinCode?: string; schoolId?: string } {
  return pick.mode === 'code' ? { joinCode: pick.joinCode } : { schoolId: pick.school?.id }
}

export function isSchoolPickComplete(pick: SchoolPick): boolean {
  return pick.mode === 'code' ? pick.joinCode.trim().length > 0 : !!pick.school
}

export function SchoolPicker({ value, onChange }: { value: SchoolPick; onChange: (pick: SchoolPick) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SchoolSearchResult[] | null>(null)
  const [searching, setSearching] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef('')

  function handleQuery(q: string) {
    setQuery(q)
    latest.current = q
    if (timer.current) clearTimeout(timer.current)
    if (q.trim().length < 2) {
      setResults(null)
      setSearching(false)
      return
    }
    setSearching(true)
    timer.current = setTimeout(async () => {
      const found = await searchSchools(q)
      if (latest.current !== q) return // a newer search is in flight
      setResults(found)
      setSearching(false)
    }, 300)
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1 text-sm" role="tablist">
        {([['code', 'School code'], ['directory', 'Search directory']] as const).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={value.mode === mode}
            onClick={() => onChange(mode === 'code' ? { mode, joinCode: '' } : { mode, school: null })}
            className={`py-1.5 rounded-md font-medium transition-colors ${
              value.mode === mode ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {value.mode === 'code' ? (
        <div className="space-y-2">
          <Label htmlFor="joinCode">School join code</Label>
          <Input
            id="joinCode" required
            value={value.joinCode}
            onChange={(e) => onChange({ mode: 'code', joinCode: e.target.value })}
            placeholder="ABC123"
            className="uppercase tracking-widest"
          />
          <p className="text-xs text-gray-400">
            Ask your school administrator for the 6-character code, or search the directory instead.
          </p>
        </div>
      ) : value.school ? (
        <div className="flex items-start gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
          <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900">{value.school.name}</p>
            <SchoolMeta school={value.school} />
          </div>
          <button
            type="button"
            onClick={() => onChange({ mode: 'directory', school: null })}
            className="text-xs font-medium text-primary hover:underline shrink-0"
          >
            Change
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="schoolSearch">Find your school</Label>
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              id="schoolSearch"
              autoComplete="off"
              value={query}
              onChange={(e) => handleQuery(e.target.value)}
              placeholder="School name, EMIS number, town or code"
              className="pl-9"
            />
            {searching && <Spinner className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />}
          </div>

          {results && !searching && (
            results.length === 0 ? (
              <p className="text-xs text-gray-500 px-1">
                No schools match &ldquo;{query.trim()}&rdquo;. Check the spelling, or ask your school for its join code.
              </p>
            ) : (
              <ul className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100" role="listbox">
                {results.map((school) => (
                  <li key={school.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => onChange({ mode: 'directory', school })}
                      className="w-full text-left flex items-start gap-3 px-3 py-2.5 hover:bg-gray-50 transition-colors"
                    >
                      <SchoolIcon className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-gray-900">{school.name}</span>
                        <SchoolMeta school={school} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}
          <p className="text-xs text-gray-400">Your school&apos;s principal or deputy principal will need to approve you.</p>
        </div>
      )}
    </div>
  )
}

function SchoolMeta({ school }: { school: SchoolSearchResult }) {
  const parts = [school.address, school.emis_number && `EMIS ${school.emis_number}`].filter(Boolean)
  if (!parts.length) return null
  return <span className="block text-xs text-gray-500 truncate">{parts.join(' · ')}</span>
}
