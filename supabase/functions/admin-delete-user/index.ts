import { serve } from "https://deno.land/std@0.208.0/http/server.ts"
import { adminHandler, getRole, requireUserId } from '../_shared/http.ts'
import { HttpError, assertCanManage } from '../_shared/rules.ts'

// Deleting only the profile row (what the dashboard used to do) left the login working. This
// deletes the auth user; profiles/posts follow through their ON DELETE CASCADE foreign keys.
serve(adminHandler(async ({ supabase, caller, body }) => {
  const userId = requireUserId(body.userId)

  if (userId === caller.id) {
    throw new HttpError(403, 'You cannot delete your own account')
  }

  const targetRole = await getRole(supabase, userId)
  assertCanManage(caller.role, targetRole)

  const { error } = await supabase.auth.admin.deleteUser(userId)
  if (error) {
    console.error('Failed to delete user:', error)
    throw new HttpError(
      500,
      'Failed to delete the user. If they authored content (e.g. news), reassign or remove it first.',
    )
  }

  // Safety net for databases where the profiles FK is not set to cascade.
  await supabase.from('profiles').delete().eq('user_id', userId)

  return { success: true }
}))
