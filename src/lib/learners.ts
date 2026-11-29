import { isValidEmail, isValidSAId } from '@/lib/validation'
import type { Gender } from '@/lib/types/database'

// Learner fields shared by the Add/Edit dialog, the CSV import and the
// server actions, so client and server validate identically.

export interface LearnerInput {
  name: string
  surname: string
  id_number: string
  date_of_birth: string // YYYY-MM-DD or ''
  gender: Gender | ''
  home_language: string
  parent_name: string
  parent_contact: string
  parent_email: string
}

export const EMPTY_LEARNER: LearnerInput = {
  name: '', surname: '', id_number: '', date_of_birth: '', gender: '',
  home_language: '', parent_name: '', parent_contact: '', parent_email: '',
}

export const GENDER_LABELS: Record<Gender, string> = { male: 'Male', female: 'Female', other: 'Other' }

// South Africa's official languages, offered as suggestions (free text allowed)
export const HOME_LANGUAGES = [
  'English', 'Afrikaans', 'isiZulu', 'isiXhosa', 'Sepedi', 'Setswana', 'Sesotho',
  'Xitsonga', 'siSwati', 'Tshivenda', 'isiNdebele', 'South African Sign Language',
]

export const LEARNER_CSV_COLUMNS = [
  'name', 'surname', 'id_number', 'date_of_birth', 'gender',
  'home_language', 'parent_name', 'parent_contact', 'parent_email',
]
export const LEARNER_CSV_REQUIRED = ['name', 'surname']

/** "M", "boy", "Female" → gender; blank → ''; anything else → null (invalid). */
export function parseGender(value: string | undefined): Gender | '' | null {
  const v = (value ?? '').trim().toLowerCase()
  if (!v) return ''
  if (['m', 'male', 'boy'].includes(v)) return 'male'
  if (['f', 'female', 'girl'].includes(v)) return 'female'
  if (['o', 'other', 'x'].includes(v)) return 'other'
  return null
}

/**
 * Accepts YYYY-MM-DD and the SA spreadsheet habit DD/MM/YYYY (or with - or .).
 * Returns YYYY-MM-DD, '' for blank, or null when it can't be read.
 */
export function parseDate(value: string | undefined): string | null {
  const v = (value ?? '').trim()
  if (!v) return ''
  let y: number, m: number, d: number
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  const dmy = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]]
  else if (dmy) [d, m, y] = [+dmy[1], +dmy[2], +dmy[3]]
  else return null
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return date.toISOString().slice(0, 10)
}

/** YYYY-MM-DD from the first 6 digits (YYMMDD) of a SA ID number. */
export function dobFromSAId(id: string): string {
  if (id.length < 6) return ''
  const yy = parseInt(id.slice(0, 2), 10)
  const currentYY = new Date().getFullYear() % 100
  const yyyy = yy <= currentYY ? 2000 + yy : 1900 + yy
  return parseDate(`${yyyy}-${id.slice(2, 4)}-${id.slice(4, 6)}`) || ''
}

export function normaliseLearnerInput(input: LearnerInput): LearnerInput {
  const id = input.id_number.replace(/\s/g, '')
  return {
    name: input.name.trim(),
    surname: input.surname.trim(),
    id_number: id,
    // Blank DOB + valid SA ID → derive it from the ID
    date_of_birth: input.date_of_birth || (isValidSAId(id) ? dobFromSAId(id) : ''),
    gender: input.gender,
    home_language: input.home_language.trim(),
    parent_name: input.parent_name.trim(),
    parent_contact: input.parent_contact.trim(),
    parent_email: input.parent_email.trim().toLowerCase(),
  }
}

/** Field-level problems, empty when valid. Expects normalised input. */
export function validateLearnerInput(input: LearnerInput): string[] {
  const errors: string[] = []
  if (!input.name) errors.push('Name is required')
  if (!input.surname) errors.push('Surname is required')
  if (input.id_number && !isValidSAId(input.id_number)) errors.push('ID number is not a valid SA ID')
  if (input.date_of_birth) {
    if (!parseDate(input.date_of_birth)) errors.push('Date of birth is not a valid date')
    else if (new Date(input.date_of_birth) > new Date()) errors.push('Date of birth is in the future')
  }
  if (input.gender && !(input.gender in GENDER_LABELS)) errors.push('Gender must be male, female or other')
  if (input.parent_email && !isValidEmail(input.parent_email)) errors.push('Parent email is not valid')
  if (input.name.length > 100 || input.surname.length > 100) errors.push('Name is too long')
  return errors
}

/** DB columns for insert/update — empty strings become null. */
export function learnerColumns(input: LearnerInput) {
  return {
    name: input.name,
    surname: input.surname,
    id_number: input.id_number || null,
    date_of_birth: input.date_of_birth || null,
    gender: input.gender || null,
    home_language: input.home_language || null,
    parent_name: input.parent_name || null,
    parent_contact: input.parent_contact || null,
    parent_email: input.parent_email || null,
  }
}
