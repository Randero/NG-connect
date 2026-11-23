// Pure permission and validation rules for the admin edge functions.
// No imports on purpose, so the logic can be unit-tested without Deno or Supabase.

export const ROLES = ['user', 'moderator', 'manager', 'admin'] as const
export type Role = typeof ROLES[number]
export type CallerRole = 'admin' | 'manager'

export const MIN_PASSWORD_LENGTH = 8
// bcrypt, which Supabase Auth uses, ignores everything after 72 bytes.
export const MAX_PASSWORD_LENGTH = 72

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Roles each caller may hand out. Managers can only create/promote to non-staff-admin roles. */
const ASSIGNABLE: Record<CallerRole, readonly Role[]> = {
  admin: ROLES,
  manager: ['user', 'moderator'],
}

/** Roles each caller may act on (reset password, change role). Managers cannot touch admins or peers. */
const MANAGEABLE: Record<CallerRole, readonly Role[]> = {
  admin: ROLES,
  manager: ['user', 'moderator'],
}

export const isRole = (value: unknown): value is Role =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value)

export const isCallerRole = (value: unknown): value is CallerRole =>
  value === 'admin' || value === 'manager'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_RE.test(value)

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
export const isEmail = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value)

export function assertValidPassword(value: unknown): asserts value is string {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Password is required')
  }
  if (value.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
  }
  if (new TextEncoder().encode(value).length > MAX_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at most ${MAX_PASSWORD_LENGTH} bytes`)
  }
}

export function assertCanAssign(caller: CallerRole, newRole: Role): void {
  if (!ASSIGNABLE[caller].includes(newRole)) {
    throw new HttpError(403, `Your role cannot assign the "${newRole}" role`)
  }
}

export function assertCanManage(caller: CallerRole, targetRole: Role): void {
  if (!MANAGEABLE[caller].includes(targetRole)) {
    throw new HttpError(403, `Your role cannot modify "${targetRole}" accounts`)
  }
}

/** Returns a trimmed string within [min, max] characters, or throws a 400. */
export function requireText(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} is required`)
  }
  const trimmed = value.trim()
  if (trimmed.length < min || trimmed.length > max) {
    throw new HttpError(400, `${field} must be between ${min} and ${max} characters`)
  }
  return trimmed
}

const PHONE_RE = /^[+]?[0-9\-() ]{7,20}$/
export function optionalPhone(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || !PHONE_RE.test(value.trim())) {
    throw new HttpError(400, 'Phone number is not valid')
  }
  return value.trim()
}
