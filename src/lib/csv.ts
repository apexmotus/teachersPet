import Papa from 'papaparse'

// Browser-side CSV helpers for the bulk import dialogs.

export const MAX_IMPORT_ROWS = 1000
export const MAX_IMPORT_BYTES = 1024 * 1024

/** "Parent Email " → "parent_email" so headers match case/space-insensitively. */
function normaliseHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

export type CsvParseResult =
  | { ok: true; rows: Record<string, string>[]; headers: string[] }
  | { ok: false; error: string }

export function parseCsvFile(file: File): Promise<CsvParseResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    return Promise.resolve({ ok: false, error: 'File is larger than 1 MB. Split it into smaller files.' })
  }
  return new Promise((resolve) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: normaliseHeader,
      transform: (value) => value.trim(),
      complete: ({ data, meta, errors }) => {
        const fatal = errors.find((e) => e.type !== 'FieldMismatch')
        if (fatal) {
          resolve({ ok: false, error: `Could not read the file (row ${fatal.row ?? '?'}): ${fatal.message}` })
          return
        }
        if (data.length === 0) {
          resolve({ ok: false, error: 'The file has no rows.' })
          return
        }
        if (data.length > MAX_IMPORT_ROWS) {
          resolve({ ok: false, error: `The file has ${data.length} rows; the limit is ${MAX_IMPORT_ROWS}.` })
          return
        }
        resolve({ ok: true, rows: data, headers: meta.fields ?? [] })
      },
      error: (err) => resolve({ ok: false, error: err.message }),
    })
  })
}

/** Check that required columns are present; returns the missing ones. */
export function missingColumns(headers: string[], required: string[]): string[] {
  return required.filter((col) => !headers.includes(col))
}

export function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = Papa.unparse({ fields: headers, data: rows })
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
