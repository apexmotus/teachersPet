'use client'

import { useMemo, useRef, useState } from 'react'
import { Download, FileUp, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { checkLearnerIds, importLearners, type LearnerImportResult } from '@/app/actions/learners'
import { downloadCsv, missingColumns, parseCsvFile } from '@/lib/csv'
import {
  GENDER_LABELS,
  LEARNER_CSV_COLUMNS,
  LEARNER_CSV_REQUIRED,
  normaliseLearnerInput,
  parseDate,
  parseGender,
  validateLearnerInput,
  type LearnerInput,
} from '@/lib/learners'
import type { Class, Gender } from '@/lib/types/database'

/** A CSV row as edited in the preview. Raw text is kept so bad values stay visible. */
interface Row {
  key: number
  line: number // line in the CSV file (header is line 1)
  name: string
  surname: string
  id_number: string
  dob: string
  gender: string
  home_language: string
  parent_name: string
  parent_contact: string
  parent_email: string
}

const inputClass =
  'w-full min-w-0 rounded border border-transparent bg-transparent px-1.5 py-1 text-xs hover:border-gray-200 focus:border-primary focus:bg-white focus:outline-none'

/** Row → LearnerInput, or the reason it can't be converted. */
function toInput(row: Row): { input: LearnerInput } | { error: string } {
  const dob = parseDate(row.dob)
  if (dob === null) return { error: 'Date of birth: use YYYY-MM-DD or DD/MM/YYYY' }
  const gender = parseGender(row.gender)
  if (gender === null) return { error: 'Gender must be male, female or other' }
  return {
    input: normaliseLearnerInput({
      name: row.name,
      surname: row.surname,
      id_number: row.id_number,
      date_of_birth: dob,
      gender,
      home_language: row.home_language,
      parent_name: row.parent_name,
      parent_contact: row.parent_contact,
      parent_email: row.parent_email,
    }),
  }
}

export function ImportLearnersDialog({
  open,
  onClose,
  classes,
}: {
  open: boolean
  onClose: () => void
  classes: Pick<Class, 'id' | 'name' | 'grade'>[]
}) {
  const [classId, setClassId] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [existingIds, setExistingIds] = useState<Set<string>>(new Set())
  const [checkingIds, setCheckingIds] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<LearnerImportResult | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const selectedClass = classes.find((c) => c.id === classId)

  async function refreshExistingIds(ids: string[]) {
    const valid = ids.filter((id) => /^\d{13}$/.test(id))
    if (!valid.length) return
    setCheckingIds(true)
    const res = await checkLearnerIds(valid)
    setCheckingIds(false)
    if ('error' in res) { setFileError(res.error); return }
    setExistingIds((s) => new Set([...s, ...res]))
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    setFileError(null)
    setReading(true)
    const parsed = await parseCsvFile(file)
    setReading(false)
    if (!parsed.ok) { setFileError(parsed.error); return }

    const missing = missingColumns(parsed.headers, LEARNER_CSV_REQUIRED)
    if (missing.length) {
      setFileError(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Use the template.`)
      return
    }

    const next: Row[] = parsed.rows.map((r, i) => ({
      key: i,
      line: i + 2,
      name: r.name ?? '',
      surname: r.surname ?? '',
      id_number: (r.id_number ?? '').replace(/\s/g, ''),
      dob: r.date_of_birth ?? '',
      gender: r.gender ?? '',
      home_language: r.home_language ?? '',
      parent_name: r.parent_name ?? '',
      parent_contact: r.parent_contact ?? '',
      parent_email: r.parent_email ?? '',
    }))
    setRows(next)
    await refreshExistingIds(next.map((r) => r.id_number))
  }

  function update(key: number, patch: Partial<Row>) {
    setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, ...patch } : r)) ?? null)
  }

  const idCounts = useMemo(() => {
    const counts = new Map<string, number>()
    rows?.forEach((r) => { if (r.id_number) counts.set(r.id_number, (counts.get(r.id_number) ?? 0) + 1) })
    return counts
  }, [rows])

  const checked = (rows ?? []).map((row) => {
    const converted = toInput(row)
    if ('error' in converted) return { row, error: converted.error }
    const { input } = converted
    const errors = validateLearnerInput(input)
    if (input.id_number && (idCounts.get(input.id_number) ?? 0) > 1) errors.push('ID number appears more than once in the file')
    if (input.id_number && existingIds.has(input.id_number)) errors.push('ID number already belongs to a learner in your school')
    return errors.length ? { row, error: errors.join('; ') } : { row, input }
  })
  const valid = checked.filter((c): c is { row: Row; input: LearnerInput } => 'input' in c && !!c.input)
  const invalidCount = checked.length - valid.length

  async function handleImport() {
    if (!classId) return
    setImporting(true)
    setFileError(null)
    const res = await importLearners(classId, valid.map(({ row, input }) => ({ ...input, row: row.line })))
    setImporting(false)
    if ('error' in res) { setFileError(res.error); return }
    setResult(res)
  }

  function reset() {
    setRows(null)
    setExistingIds(new Set())
    setFileError(null)
    setResult(null)
    if (fileInput.current) fileInput.current.value = ''
  }

  function handleClose() {
    if (importing) return
    reset()
    setClassId('')
    onClose()
  }

  function downloadTemplate() {
    downloadCsv('learners-template.csv', LEARNER_CSV_COLUMNS, [
      ['Thabo', 'Mokoena', '1001015800086', '', 'male', 'Setswana', 'Naledi Mokoena', '082 000 0000', 'naledi@example.com'],
      ['Ayanda', 'Nkosi', '', '14/03/2011', 'female', 'isiZulu', '', '', ''],
    ])
  }

  const cols: { key: keyof Row; label: string; width?: string }[] = [
    { key: 'name', label: 'Name' },
    { key: 'surname', label: 'Surname' },
    { key: 'id_number', label: 'ID number', width: 'w-32' },
    { key: 'dob', label: 'Date of birth', width: 'w-28' },
    { key: 'home_language', label: 'Home language' },
    { key: 'parent_name', label: 'Parent name' },
    { key: 'parent_contact', label: 'Parent phone' },
    { key: 'parent_email', label: 'Parent email' },
  ]

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className={rows && !result ? 'max-w-6xl' : 'max-w-lg'}>
        <DialogHeader>
          <DialogTitle>
            Import learners{selectedClass && rows ? ` into ${selectedClass.name}` : ''}
          </DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-3 py-2 text-sm">
            <p className="text-green-700 font-medium">
              {result.imported} learner{result.imported === 1 ? '' : 's'} imported into {selectedClass?.name}.
            </p>
            {(result.failed.length > 0 || invalidCount > 0) && (
              <p className="text-gray-600">
                {result.failed.length + invalidCount} row{result.failed.length + invalidCount === 1 ? ' was' : 's were'} skipped.
              </p>
            )}
            {result.failed.length > 0 && (
              <ul className="max-h-48 overflow-y-auto rounded-lg border border-gray-100 divide-y divide-gray-50 text-xs">
                {result.failed.map((f, i) => (
                  <li key={i} className="px-3 py-1.5">Line {f.row} ({f.name}): {f.error}</li>
                ))}
              </ul>
            )}
          </div>
        ) : !rows ? (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Class *</Label>
              <Select value={classId} onValueChange={(v) => setClassId(v ?? '')}>
                <SelectTrigger>
                  <span className="flex-1 text-left text-sm truncate">
                    {selectedClass ? `${selectedClass.name} — Gr ${selectedClass.grade}` : 'Choose the class for this file'}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} — Gr {c.grade}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">Every learner in the file is added to this class.</p>
            </div>

            <p className="text-sm text-gray-600">
              Columns: <code className="text-xs">name</code> and <code className="text-xs">surname</code> (required),{' '}
              <code className="text-xs">id_number</code>, <code className="text-xs">date_of_birth</code>,{' '}
              <code className="text-xs">gender</code>, <code className="text-xs">home_language</code>,{' '}
              <code className="text-xs">parent_name</code>, <code className="text-xs">parent_contact</code>,{' '}
              <code className="text-xs">parent_email</code>. Date of birth is filled in from a SA ID number when
              left blank. Up to 1,000 rows.
            </p>
            <Button variant="outline" size="sm" className="gap-2" onClick={downloadTemplate}>
              <Download className="w-4 h-4" /> Download template
            </Button>

            <label
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed py-10 transition-colors ${
                classId
                  ? 'border-gray-200 cursor-pointer hover:border-primary/50 hover:bg-primary/5'
                  : 'border-gray-100 opacity-50 cursor-not-allowed'
              }`}
            >
              {reading ? <Spinner className="text-primary text-xl" /> : <FileUp className="w-6 h-6 text-gray-400" />}
              <span className="text-sm font-medium text-gray-700">
                {reading ? 'Reading file…' : classId ? 'Choose a CSV file' : 'Choose a class first'}
              </span>
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                disabled={!classId}
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
            {fileError && <p className="text-sm text-red-600">{fileError}</p>}
          </div>
        ) : (
          <div className="space-y-3 py-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-green-700 font-medium">{valid.length} ready to import</span>
              <span className="text-red-700">{invalidCount} with problems</span>
              {checkingIds && <span className="text-gray-400 inline-flex items-center gap-1.5"><Spinner /> Checking ID numbers…</span>}
              <span className="text-gray-500">Click a cell to fix it. Rows with problems are skipped.</span>
            </div>

            <div className="max-h-[55vh] overflow-auto rounded-lg border border-gray-200">
              <table className="w-full text-xs min-w-[1100px]">
                <thead className="sticky top-0 bg-gray-50 text-left text-gray-500">
                  <tr>
                    <th className="px-2 py-2 font-medium w-10">Line</th>
                    {cols.slice(0, 4).map((c) => <th key={c.key} className={`px-2 py-2 font-medium ${c.width ?? ''}`}>{c.label}</th>)}
                    <th className="px-2 py-2 font-medium w-24">Gender</th>
                    {cols.slice(4).map((c) => <th key={c.key} className="px-2 py-2 font-medium">{c.label}</th>)}
                    <th className="px-2 py-2 font-medium w-56">Status</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {checked.map(({ row, error }) => {
                    const cell = (c: (typeof cols)[number]) => (
                      <td key={c.key} className="px-1">
                        <input
                          aria-label={c.label}
                          className={inputClass}
                          value={row[c.key] as string}
                          onChange={(e) => update(row.key, { [c.key]: c.key === 'id_number' ? e.target.value.replace(/\D/g, '') : e.target.value })}
                          onBlur={c.key === 'id_number' ? (e) => refreshExistingIds([e.target.value]) : undefined}
                        />
                      </td>
                    )
                    const gender = parseGender(row.gender)
                    return (
                      <tr key={row.key} className={error ? 'bg-red-50/50' : ''}>
                        <td className="px-2 text-gray-400">{row.line}</td>
                        {cols.slice(0, 4).map(cell)}
                        <td className="px-1">
                          <select
                            aria-label="Gender"
                            className={inputClass}
                            value={gender ?? row.gender}
                            onChange={(e) => update(row.key, { gender: e.target.value })}
                          >
                            <option value="">—</option>
                            {gender === null && <option value={row.gender}>{row.gender} (?)</option>}
                            {(Object.entries(GENDER_LABELS) as [Gender, string][]).map(([v, l]) => (
                              <option key={v} value={v}>{l}</option>
                            ))}
                          </select>
                        </td>
                        {cols.slice(4).map(cell)}
                        <td className="px-2 py-1.5">
                          {error ? <span className="text-red-700">{error}</span> : <span className="text-green-700">Ready</span>}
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
                    )
                  })}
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
              <Button onClick={handleImport} loading={importing} disabled={checkingIds || valid.length === 0}>
                {importing ? 'Importing…' : `Import ${valid.length} learner${valid.length === 1 ? '' : 's'}`}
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
