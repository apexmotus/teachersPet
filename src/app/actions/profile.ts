'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export type UpdateProfilePayload = {
  name: string
  surname: string
  phone: string
  idNumber: string
  address: string
}

export type UpdateProfileResult =
  | { ok: true }
  | { ok: false; error: string }

export async function updateProfile(payload: UpdateProfilePayload): Promise<UpdateProfileResult> {
  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { ok: false, error: 'Not authenticated.' }

  // Role, school and approval status are deliberately not editable here —
  // they change only through the approval / staff-management flows.
  const admin = createAdminClient()
  const { error } = await admin
    .from('profiles')
    .update({
      name:      payload.name,
      surname:   payload.surname,
      phone:     payload.phone    || null,
      id_number: payload.idNumber || null,
      address:   payload.address  || null,
    })
    .eq('id', user.id)

  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
