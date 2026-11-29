'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import {
  learnerColumns,
  normaliseLearnerInput,
  validateLearnerInput,
  type LearnerInput,
} from '@/lib/learners'

type Result = { ok: true } | { ok: false; error: string }

type LearnerPayload = LearnerInput & { class_id: string }

const LEADERSHIP = ['dh', 'dp', 'principal']

async function getContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase
    .from('profiles')
    .select('school_id, role')
    .eq('id', user.id)
    .single()
  if (!profile?.school_id) return null
  return { supabase, schoolId: profile.school_id, role: profile.role }
}

async function classBelongsToSchool(ctx: NonNullable<Awaited<ReturnType<typeof getContext>>>, classId: string) {
  if (!classId) return false
  const { data } = await ctx.supabase
    .from('classes')
    .select('id')
    .eq('id', classId)
    .eq('school_id', ctx.schoolId)
    .maybeSingle()
  return !!data
}

/** ID numbers already used by another learner in the school. */
async function idsInUse(
  ctx: NonNullable<Awaited<ReturnType<typeof getContext>>>,
  ids: string[],
  excludeLearnerId?: string,
): Promise<Set<string>> {
  if (!ids.length) return new Set()
  let query = ctx.supabase
    .from('learners')
    .select('id_number')
    .eq('school_id', ctx.schoolId)
    .in('id_number', ids)
  if (excludeLearnerId) query = query.neq('id', excludeLearnerId)
  const { data } = await query
  return new Set((data ?? []).map((l) => l.id_number!).filter(Boolean))
}

async function saveLearner(payload: LearnerPayload, learnerId?: string): Promise<Result> {
  const input = normaliseLearnerInput(payload)
  const errors = validateLearnerInput(input)
  if (errors.length) return { ok: false, error: errors.join('. ') + '.' }

  const ctx = await getContext()
  if (!ctx) return { ok: false, error: 'No school associated with your account.' }
  if (!(await classBelongsToSchool(ctx, payload.class_id))) return { ok: false, error: 'Invalid class.' }

  if (input.id_number && (await idsInUse(ctx, [input.id_number], learnerId)).size) {
    return { ok: false, error: 'Another learner in your school already has this ID number.' }
  }

  const row = { ...learnerColumns(input), class_id: payload.class_id }
  const { error } = learnerId
    ? await ctx.supabase.from('learners').update(row).eq('id', learnerId).eq('school_id', ctx.schoolId)
    : await ctx.supabase.from('learners').insert({ ...row, school_id: ctx.schoolId })

  if (error) return { ok: false, error: error.message }
  revalidatePath('/learners')
  return { ok: true }
}

export async function createLearner(payload: LearnerPayload): Promise<Result> {
  return saveLearner(payload)
}

export async function updateLearner(id: string, payload: LearnerPayload): Promise<Result> {
  return saveLearner(payload, id)
}

export async function deleteLearner(id: string): Promise<Result> {
  const ctx = await getContext()
  if (!ctx) return { ok: false, error: 'No school associated with your account.' }

  const { error } = await ctx.supabase
    .from('learners')
    .delete()
    .eq('id', id)
    .eq('school_id', ctx.schoolId)

  if (error) return { ok: false, error: error.message }
  revalidatePath('/learners')
  return { ok: true }
}

// ── CSV import (leadership only) ─────────────────────────────────────────────

/** CSV preview: which of these ID numbers already belong to a learner in the school. */
export async function checkLearnerIds(ids: string[]): Promise<string[] | { error: string }> {
  const ctx = await getContext()
  if (!ctx || !LEADERSHIP.includes(ctx.role)) return { error: 'Only school leadership can import learners.' }
  const unique = [...new Set(ids.filter((id) => /^\d{13}$/.test(id)))].slice(0, 1000)
  return [...(await idsInUse(ctx, unique))]
}

export type LearnerImportResult = {
  imported: number
  failed: { row: number; name: string; error: string }[]
}

/**
 * Insert every valid row into one class. Rows are re-validated here — the
 * client preview is only a convenience. `row` numbers are the caller's.
 */
export async function importLearners(
  classId: string,
  rows: (LearnerInput & { row: number })[],
): Promise<LearnerImportResult | { error: string }> {
  const ctx = await getContext()
  if (!ctx || !LEADERSHIP.includes(ctx.role)) return { error: 'Only school leadership can import learners.' }
  if (rows.length === 0) return { error: 'There are no rows to import.' }
  if (rows.length > 1000) return { error: 'Import at most 1,000 learners at a time.' }
  if (!(await classBelongsToSchool(ctx, classId))) return { error: 'Choose a class from your school.' }

  const result: LearnerImportResult = { imported: 0, failed: [] }
  const inputs = rows.map((r) => ({ row: r.row, input: normaliseLearnerInput(r) }))
  const existing = await idsInUse(ctx, inputs.map((i) => i.input.id_number).filter(Boolean))
  const seenIds = new Set<string>()
  const toInsert = []

  for (const { row, input } of inputs) {
    const name = `${input.name} ${input.surname}`.trim() || '(blank)'
    const errors = validateLearnerInput(input)
    if (input.id_number) {
      if (existing.has(input.id_number)) errors.push('ID number already belongs to a learner in your school')
      else if (seenIds.has(input.id_number)) errors.push('ID number appears more than once in the file')
      seenIds.add(input.id_number)
    }
    if (errors.length) {
      result.failed.push({ row, name, error: errors.join('; ') })
      continue
    }
    toInsert.push({ ...learnerColumns(input), class_id: classId, school_id: ctx.schoolId })
  }

  if (toInsert.length) {
    const { error } = await ctx.supabase.from('learners').insert(toInsert)
    if (error) return { error: `Nothing was imported: ${error.message}` }
    result.imported = toInsert.length
  }

  revalidatePath('/learners')
  return result
}
