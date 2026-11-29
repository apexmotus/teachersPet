'use client'

import { useMemo, useRef, useState } from 'react'
import { Download, FileUp, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { checkStaffEmails, importStaff, type StaffImportResult } from '@/app/actions/staff'
import { downloadCsv, missingColumns, parseCsvFile } from '@/lib/csv'
import {
  STAFF_CSV_COLUMNS,
  STAFF_CSV_REQUIRED,
  STAFF_ROLE_LABELS,
  parseRole,
  validateStaffInput,
  type EmailStatus,
} from '@/lib/staff'
import { isValidEmail } from '@/lib/validation'
import type { Role } from '@/lib/types/database'

interface Row {
  key: number
  name: string
  surname: string
  email: string
  role: Role | ''
  phone: string
  idNumber: string
  resend: boolean
}

type RowState =
  | { kind: 'error'; message: string }
  | { kind: 'checking' }
  | { kind: 'new' }
  | { kind: 'invited' }
  | { kind: 'active' }

const inputClass =
  'w-full min-w-0 rounded border border-transparent bg-transparent px-1.5 py-1 text-xs hover:border-gray-200 focus:border-primary focus:bg-white focus:outline-none'

export function ImportStaffDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [statuses, setStatuses] = useState<Record<string, EmailStatus>>({})
  const [checking, setChecking] = useState<Set<string>>(new Set())
  const [fileError, setFileError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<StaffImportResult | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function checkEmails(emails: string[]) {
    const wanted = emails.map((e) => e.trim().toLowerCase()).filter(isValidEmail)
    if (!wanted.length) return
    setChecking((c) => new Set([...c, ...wanted]))
    const res = await checkStaffEmails(wanted)
    setChecking((c) => {
      const next = new Set(c)
      wanted.forEach((e) => next.delete(e))
      return next
    })
    if ('error' in res) {
      setFileError(res.error as string)
      return
    }
    setStatuses((s) => ({ ...s, ...res }))
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    setFileError(null)
    setReading(true)
    const parsed = await parseCsvFile(file)
    setReading(false)
    if (!parsed.ok) { setFileError(parsed.error); return }

    const missing = missingColumns(parsed.headers, STAFF_CSV_REQUIRED)
    if (missing.length) {
      setFileError(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Use the template.`)
      return
    }

    const next = parsed.rows.map((r, i) => ({
      key: i,
      name: r.name ?? '',
      surname: r.surname ?? '',
      email: r.email ?? '',
      role: parseRole(r.role) ?? ('' as const),
      phone: r.phone ?? '',
      idNumber: (r.id_number ?? '').replace(/\s/g, ''),
      resend: false,
    }))
    setRows(next)
    await checkEmails(next.map((r) => r.email))
  }

  function update(key: number, patch: Partial<Row>) {
    setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, ...patch } : r)) ?? null)
  }

  // Duplicate emails within the file
  const emailCounts = useMemo(() => {
    const counts = new Map<string, number>()
    rows?.forEach((r) => {
      const e = r.email.trim().toLowerCase()
      if (e) counts.set(e, (counts.get(e) ?? 0) + 1)
    })
    return counts
  }, [rows])

  function rowState(row: Row): RowState {
    if (!row.role) return { kind: 'error', message: 'Role not recognised: pick one' }
    const problems = validateStaffInput({ ...row, role: row.role })
    if (problems.length) return { kind: 'error', message: problems.join('; ') }
    const email = row.email.trim().toLowerCase()
    if ((emailCounts.get(email) ?? 0) > 1) return { kind: 'error', message: 'Email appears more than once in the file' }
    if (checking.has(email)) return { kind: 'checking' }
    const status = statuses[email]
    if (!status) return { kind: 'checking' }
    return { kind: status }
  }

  const states = rows?.map((r) => ({ row: r, state: rowState(r) })) ?? []
  const toAdd = states.filter((s) => s.state.kind === 'new')
  const toResend = states.filter((s) => s.state.kind === 'invited' && s.row.resend)
  const blocked = states.filter((s) => ['error', 'active'].includes(s.state.kind))
  const stillChecking = states.some((s) => s.state.kind === 'checking')

  async function handleImport() {
    setImporting(true)
    const res = await importStaff(
      toAdd.map(({ row }) => ({ ...row, role: row.role as Role })),
      toResend.map(({ row }) => row.email),
    )
    setImporting(false)
    if ('error' in res) { setFileError(res.error); return }
    setResult(res)
  }

  function reset() {
    setRows(null)
    setStatuses({})
    setFileError(null)
    setResult(null)
    if (fileInput.current) fileInput.current.value = ''
  }

  function handleClose() {
    if (importing) return
    reset()
    onClose()
  }

  function downloadTemplate() {
    downloadCsv('staff-template.csv', STAFF_CSV_COLUMNS, [
      ['Thabo', 'Mokoena', 'thabo.mokoena@school.co.za', 'teacher', '082 000 0000', ''],
      ['Lerato', 'Dlamini', 'lerato.dlamini@school.co.za', 'dh', '', ''],
    ])
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className={rows && !result ? 'max-w-5xl' : 'max-w-lg'}>
        <DialogHeader>
          <DialogTitle>Import staff from CSV</DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-3 py-2 text-sm">
            <p className="text-green-700 font-medium">
              {result.added} added{result.resent ? `, ${result.resent} invitation${result.resent === 1 ? '' : 's'} re-sent` : ''}.
            </p>
            {result.emailsFailed > 0 && (
              <p className="text-amber-700">
                {result.emailsFailed} invitation email{result.emailsFailed === 1 ? '' : 's'} could not be sent. Use
                &ldquo;Re-send&rdquo; in the invitations list.
              </p>
            )}
            {result.failed.length > 0 && (
              <div>
                <p className="text-gray-700 font-medium mb-1">{result.failed.length} skipped:</p>
                <ul className="max-h-48 overflow-y-auto rounded-lg border border-gray-100 divide-y divide-gray-50 text-xs">
                  {result.failed.map((f, i) => (
                    <li key={i} className="px-3 py-1.5"><span className="font-medium">{f.email}</span>: {f.error}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : !rows ? (
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-600">
              Columns: <code className="text-xs">name</code>, <code className="text-xs">surname</code>,{' '}
              <code className="text-xs">email</code> (required), <code className="text-xs">role</code>,{' '}
              <code className="text-xs">phone</code>, <code className="text-xs">id_number</code>. Role can be
              teacher, dh, dp or principal and defaults to teacher. Up to 1,000 rows.
            </p>
            <Button variant="outline" size="sm" className="gap-2" onClick={downloadTemplate}>
              <Download className="w-4 h-4" /> Download template
            </Button>
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 py-10 cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors">
              {reading ? <Spinner className="text-primary text-xl" /> : <FileUp className="w-6 h-6 text-gray-400" />}
              <span className="text-sm font-medium text-gray-700">{reading ? 'Reading file…' : 'Choose a CSV file'}</span>
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
            {fileError && <p className="text-sm text-red-600">{fileError}</p>}
          </div>
        ) : (
          <div className="space-y-3 py-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-green-700 font-medium">{toAdd.length} to add</span>
              <span className="text-blue-700">{states.filter((s) => s.state.kind === 'invited').length} already invited</span>
              <span className="text-red-700">{blocked.length} with problems</span>
              <span className="text-gray-500">Click a cell to fix it. Rows with problems are skipped.</span>
            </div>

            <div className="max-h-[55vh] overflow-auto rounded-lg border border-gray-200">
              <table className="w-full text-xs min-w-[860px]">
                <thead className="sticky top-0 bg-gray-50 text-left text-gray-500">
                  <tr>
                    <th className="px-2 py-2 font-medium">First name</th>
                    <th className="px-2 py-2 font-medium">Surname</th>
                    <th className="px-2 py-2 font-medium">Email</th>
                    <th className="px-2 py-2 font-medium">Role</th>
                    <th className="px-2 py-2 font-medium">Phone</th>
                    <th className="px-2 py-2 font-medium">ID number</th>
                    <th className="px-2 py-2 font-medium w-56">Status</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {states.map(({ row, state }) => (
                    <tr key={row.key} className={state.kind === 'error' || state.kind === 'active' ? 'bg-red-50/50' : ''}>
                      <td className="px-1"><input aria-label="First name" className={inputClass} value={row.name} onChange={(e) => update(row.key, { name: e.target.value })} /></td>
                      <td className="px-1"><input aria-label="Surname" className={inputClass} value={row.surname} onChange={(e) => update(row.key, { surname: e.target.value })} /></td>
                      <td className="px-1">
                        <input
                          aria-label="Email" className={inputClass} value={row.email}
                          onChange={(e) => update(row.key, { email: e.target.value, resend: false })}
                          onBlur={(e) => {
                            const email = e.target.value.trim().toLowerCase()
                            if (email && !statuses[email]) checkEmails([email])
                          }}
                        />
                      </td>
                      <td className="px-1">
                        <select
                          aria-label="Role" className={inputClass} value={row.role}
                          onChange={(e) => update(row.key, { role: e.target.value as Role })}
                        >
                          {!row.role && <option value="">Choose…</option>}
                          {(Object.entries(STAFF_ROLE_LABELS) as [Role, string][]).map(([v, l]) => (
                            <option key={v} value={v}>{l}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1"><input aria-label="Phone" className={inputClass} value={row.phone} onChange={(e) => update(row.key, { phone: e.target.value })} /></td>
                      <td className="px-1"><input aria-label="ID number" className={inputClass} value={row.idNumber} onChange={(e) => update(row.key, { idNumber: e.target.value.replace(/\D/g, '') })} /></td>
                      <td className="px-2 py-1.5">
                        <StatusCell state={state} resend={row.resend} onResend={(v) => update(row.key, { resend: v })} />
                      </td>
                      <td className="px-1">
                        <button
                          type="button"
                          aria-label="Remove row"
                          onClick={() => setRows((rs) => rs?.filter((r) => r.key !== row.key) ?? null)}
                          className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {fileError && <p className="text-sm text-red-600">{fileError}</p>}
          </div>
        )}

        <DialogFooter>
          {result ? (
            <>
              <Button variant="outline" onClick={reset}>Import another file</Button>
              <Button onClick={handleClose}>Done</Button>
            </>
          ) : rows ? (
            <>
              <Button variant="outline" onClick={reset} disabled={importing}>Choose a different file</Button>
              <Button
                onClick={handleImport}
                loading={importing}
                disabled={stillChecking || toAdd.length + toResend.length === 0}
              >
                {importing
                  ? 'Importing…'
                  : `Add ${toAdd.length}${toResend.length ? ` & re-send ${toResend.length}` : ''}`}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={handleClose}>Cancel</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function StatusCell({ state, resend, onResend }: { state: RowState; resend: boolean; onResend: (v: boolean) => void }) {
  switch (state.kind) {
    case 'checking':
      return <span className="text-gray-400 inline-flex items-center gap-1.5"><Spinner /> Checking…</span>
    case 'new':
      return <span className="text-green-700">Will be added</span>
    case 'active':
      return <span className="text-red-700">Already has an active account</span>
    case 'invited':
      return (
        <label className="inline-flex items-center gap-1.5 text-blue-700 cursor-pointer">
          <input type="checkbox" checked={resend} onChange={(e) => onResend(e.target.checked)} />
          Already invited: re-send
        </label>
      )
    case 'error':
      return <span className="text-red-700">{state.message}</span>
  }
}
