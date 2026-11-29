import { isValidEmail, isValidSAId, normaliseEmail } from '@/lib/validation'
import type { Role } from '@/lib/types/database'

// Staff fields shared by the manual "Add staff" dialog, the CSV import and
// the server actions, so client and server validate identically.

export interface StaffInput {
  name: string
  surname: string
  email: string
  role: Role
  phone: string
  idNumber: string
}

export const STAFF_ROLE_LABELS: Record<Role, string> = {
  teacher: 'Teacher',
  dh: 'Departmental Head',
  dp: 'Deputy Principal',
  principal: 'Principal',
}

export const STAFF_CSV_COLUMNS = ['name', 'surname', 'email', 'role', 'phone', 'id_number']
export const STAFF_CSV_REQUIRED = ['name', 'surname', 'email']

/** Accepts codes and spelled-out roles ("Deputy Principal", "HOD"). Blank → teacher. */
export function parseRole(value: string | undefined): Role | null {
  const v = (value ?? '').trim().toLowerCase().replace(/[^a-z]/g, '')
  if (!v || v === 'teacher' || v === 'educator') return 'teacher'
  if (['dh', 'hod', 'departmentalhead', 'headofdepartment', 'depthead'].includes(v)) return 'dh'
  if (['dp', 'deputy', 'deputyprincipal'].includes(v)) return 'dp'
  if (v === 'principal') return 'principal'
  return null
}

export function normaliseStaffInput(input: StaffInput): StaffInput {
  return {
    name: input.name.trim(),
    surname: input.surname.trim(),
    email: normaliseEmail(input.email),
    role: input.role,
    phone: input.phone.trim(),
    idNumber: input.idNumber.replace(/\s/g, ''),
  }
}

/** Field-level problems, empty when valid. */
export function validateStaffInput(input: StaffInput): string[] {
  const errors: string[] = []
  if (!input.name.trim()) errors.push('First name is required')
  if (!input.surname.trim()) errors.push('Surname is required')
  if (!input.email.trim()) errors.push('Email is required')
  else if (!isValidEmail(input.email)) errors.push('Email is not valid')
  if (!(input.role in STAFF_ROLE_LABELS)) errors.push('Role is not valid')
  const id = input.idNumber.replace(/\s/g, '')
  if (id && !isValidSAId(id)) errors.push('ID number is not a valid SA ID')
  if (input.phone && !/^[\d\s+()-]{7,20}$/.test(input.phone.trim())) errors.push('Phone number is not valid')
  return errors
}

/** How an email relates to existing accounts — decides what the import does. */
export type EmailStatus =
  | 'new'      // will be added and invited
  | 'invited'  // invited to this school, hasn't set a password: can re-send
  | 'active'   // already has an account: blocked

export const INVITE_VALID_DAYS = 7
