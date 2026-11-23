import { serve } from "https://deno.land/std@0.208.0/http/server.ts"
import { adminHandler, getRole, requireUserId } from '../_shared/http.ts'
import { HttpError, assertCanManage, assertValidPassword } from '../_shared/rules.ts'

serve(adminHandler(async ({ supabase, caller, body }) => {
  const userId = requireUserId(body.userId)
  assertValidPassword(body.newPassword)
  const newPassword = body.newPassword

  // Managers must not be able to reset an admin's (or another manager's) password, which would
  // be an account takeover. Admins can reset anyone's.
  const targetRole = await getRole(supabase, userId)
  assertCanManage(caller.role, targetRole)

  const { error } = await supabase.auth.admin.updateUserById(userId, { password: newPassword })
  if (error) {
    throw new HttpError(400, error.message)
  }

  return { success: true }
}))
