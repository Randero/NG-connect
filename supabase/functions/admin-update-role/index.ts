import { serve } from "https://deno.land/std@0.208.0/http/server.ts"
import { adminHandler, getRole, requireUserId } from '../_shared/http.ts'
import { HttpError, assertCanAssign, assertCanManage, isRole } from '../_shared/rules.ts'

serve(adminHandler(async ({ supabase, caller, body }) => {
  const userId = requireUserId(body.userId)

  const newRole = body.newRole
  if (!isRole(newRole)) throw new HttpError(400, 'Invalid role')

  // Nobody changes their own role: stops a manager promoting themselves and stops the last admin
  // from accidentally demoting themselves and locking everyone out.
  if (userId === caller.id) {
    throw new HttpError(403, 'You cannot change your own role')
  }

  // Managers can only move ordinary users/moderators between user and moderator.
  const targetRole = await getRole(supabase, userId)
  assertCanManage(caller.role, targetRole)
  assertCanAssign(caller.role, newRole)

  const { error } = await supabase
    .from('profiles')
    .update({ role: newRole })
    .eq('user_id', userId)

  if (error) {
    console.error('Role update failed:', error)
    throw new HttpError(500, 'Failed to update role')
  }

  // The role is intentionally not mirrored into user_metadata (users can edit that field).
  return { success: true }
}))
