import { serve } from "https://deno.land/std@0.208.0/http/server.ts"
import { adminHandler } from '../_shared/http.ts'
import {
  HttpError,
  assertCanAssign,
  assertValidPassword,
  isEmail,
  isRole,
  optionalPhone,
  requireText,
} from '../_shared/rules.ts'

serve(adminHandler(async ({ supabase, caller, body }) => {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!isEmail(email)) throw new HttpError(400, 'A valid email address is required')

  assertValidPassword(body.password)
  const password = body.password

  const fullName = requireText(body.fullName, 'Full name', 1, 100)
  const phoneNumber = optionalPhone(body.phoneNumber)

  const role = body.role === undefined ? 'user' : body.role
  if (!isRole(role)) throw new HttpError(400, 'Invalid role')

  // Managers may only create ordinary users and moderators; only admins can mint admins/managers.
  assertCanAssign(caller.role, role)

  // The role is deliberately NOT stored in user_metadata: that field is user-editable and the
  // database trigger ignores it. The role is written to `profiles` below with the service role.
  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone_number: phoneNumber },
  })

  if (createError || !created?.user) {
    // Auth errors here are things like "already registered": safe and useful to show the admin.
    throw new HttpError(400, createError?.message ?? 'Failed to create user')
  }

  // The signup trigger has already inserted a 'user' profile, so this must update that row
  // (conflict on user_id), not insert a second one.
  const { error: profileError } = await supabase
    .from('profiles')
    .upsert(
      {
        user_id: created.user.id,
        full_name: fullName,
        email,
        phone_number: phoneNumber,
        role,
        account_status: 'active',
      },
      { onConflict: 'user_id' },
    )

  if (profileError) {
    console.error('Profile upsert failed, rolling back user:', profileError)
    await supabase.auth.admin.deleteUser(created.user.id)
    throw new HttpError(500, 'Failed to create the user profile')
  }

  return { success: true, user: { id: created.user.id, email } }
}))
