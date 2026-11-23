import { serve } from "https://deno.land/std@0.208.0/http/server.ts"
import { adminHandler, getRole, requireUserId } from '../_shared/http.ts'
import { HttpError, assertCanManage } from '../_shared/rules.ts'

// "Suspended" must really stop the person logging in. Updating profiles.account_status alone did
// nothing, so this also bans/unbans the auth user (which also blocks token refresh).
const BAN_FOREVER = '876000h' // ~100 years
const NO_BAN = 'none'

serve(adminHandler(async ({ supabase, caller, body }) => {
  const userId = requireUserId(body.userId)

  const status = body.status
  if (status !== 'active' && status !== 'suspended') {
    throw new HttpError(400, 'status must be "active" or "suspended"')
  }

  if (userId === caller.id) {
    throw new HttpError(403, 'You cannot change your own account status')
  }

  const targetRole = await getRole(supabase, userId)
  assertCanManage(caller.role, targetRole)

  const suspending = status === 'suspended'

  const { error: banError } = await supabase.auth.admin.updateUserById(userId, {
    ban_duration: suspending ? BAN_FOREVER : NO_BAN,
  })
  if (banError) {
    console.error('Failed to update auth ban state:', banError)
    throw new HttpError(500, 'Failed to update the account')
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ account_status: status })
    .eq('user_id', userId)

  if (profileError) {
    console.error('Failed to update profile status, reverting ban:', profileError)
    await supabase.auth.admin.updateUserById(userId, {
      ban_duration: suspending ? NO_BAN : BAN_FOREVER,
    })
    throw new HttpError(500, 'Failed to update the account')
  }

  return { success: true, status }
}))
