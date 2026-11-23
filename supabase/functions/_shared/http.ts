// Shared plumbing for the admin edge functions: CORS, JSON replies, and caller authorisation.
import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.50.5'
import { CallerRole, HttpError, Role, isCallerRole, isRole, isUuid } from './rules.ts'

// Set ALLOWED_ORIGINS (comma separated, e.g. "https://wunti-connect2.vercel.app") as a function
// secret to restrict browser callers. Left unset, any origin may call, but every request still
// needs a valid admin/manager bearer token.
const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const allow =
    allowedOrigins.length === 0 ? '*' : allowedOrigins.includes(origin) ? origin : allowedOrigins[0]
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  })
}

export interface Caller {
  id: string
  role: CallerRole
}

export interface Context {
  req: Request
  supabase: SupabaseClient
  caller: Caller
  body: Record<string, unknown>
}

/** Looks up a user's role. Throws 404 if they have no profile. */
export async function getRole(supabase: SupabaseClient, userId: string): Promise<Role> {
  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new HttpError(500, 'Could not look up the user')
  if (!data || !isRole(data.role)) throw new HttpError(404, 'User not found')
  return data.role
}

export function requireUserId(value: unknown): string {
  if (!isUuid(value)) throw new HttpError(400, 'A valid userId is required')
  return value
}

/**
 * Wraps an admin handler: handles CORS preflight, rejects non-POST, authenticates the caller as an
 * active admin or manager, parses the JSON body, and turns thrown HttpErrors into JSON replies.
 * Unexpected errors are logged and answered with a generic 500 (no internals leaked).
 */
export function adminHandler(handler: (ctx: Context) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders(req) })
    }

    try {
      if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed')

      const authHeader = req.headers.get('Authorization') ?? ''
      const token = authHeader.replace(/^Bearer\s+/i, '').trim()
      if (!token) throw new HttpError(401, 'Unauthorized')

      // Service-role client: used for privileged work. The caller is verified from their JWT first.
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
        { auth: { persistSession: false, autoRefreshToken: false } },
      )

      const { data: userData, error: userError } = await supabase.auth.getUser(token)
      if (userError || !userData?.user) throw new HttpError(401, 'Unauthorized')

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, account_status')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (profileError) throw new HttpError(500, 'Could not verify permissions')
      if (!profile || !isCallerRole(profile.role) || (profile.account_status ?? 'active') !== 'active') {
        throw new HttpError(403, 'Insufficient permissions')
      }

      let body: Record<string, unknown>
      try {
        const parsed = await req.json()
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
        body = parsed as Record<string, unknown>
      } catch {
        throw new HttpError(400, 'Request body must be a JSON object')
      }

      const result = await handler({
        req,
        supabase,
        caller: { id: userData.user.id, role: profile.role },
        body,
      })
      return json(req, result ?? { success: true })
    } catch (error) {
      if (error instanceof HttpError) {
        return json(req, { error: error.message }, error.status)
      }
      console.error('Unhandled error in admin function:', error)
      return json(req, { error: 'Internal server error' }, 500)
    }
  }
}
