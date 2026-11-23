import { supabase } from '@/integrations/supabase/client';

export type AdminFunction =
  | 'admin-create-user'
  | 'admin-update-password'
  | 'admin-update-role'
  | 'admin-set-account-status'
  | 'admin-delete-user';

/**
 * Calls one of the admin edge functions through the app's configured Supabase client, so the
 * request always goes to the same project as the rest of the app and carries the signed-in
 * user's token. Throws an Error with the server's message on failure.
 */
export async function callAdminFunction<T = { success: boolean }>(
  name: AdminFunction,
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });

  if (error) {
    let message = error.message;
    // For non-2xx replies supabase-js puts the Response on `context`; our functions return
    // { error: "..." } there.
    const response = (error as { context?: Response }).context;
    if (response && typeof response.json === 'function') {
      try {
        const payload = await response.json();
        if (payload?.error) message = String(payload.error);
      } catch {
        // keep the generic message
      }
    }
    throw new Error(message);
  }

  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String((data as { error: unknown }).error));
  }

  return data as T;
}
