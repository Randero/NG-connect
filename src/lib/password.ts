// Password helpers. Randomness comes from crypto.getRandomValues, never Math.random().

export const MIN_PASSWORD_LENGTH = 8;

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I/O, easy to misread when shared by phone or chat
const LOWER = 'abcdefghijkmnopqrstuvwxyz'; // no l
const DIGITS = '23456789'; // no 0/1
const SYMBOLS = '!@#$%^&*-_+=?';
const ALL = UPPER + LOWER + DIGITS + SYMBOLS;

/** Uniform random integer in [0, max) with no modulo bias. */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return buffer[0] % max;
}

const pick = (chars: string) => chars.charAt(randomInt(chars.length));

export function generateSecurePassword(length = 16): string {
  const size = Math.max(length, 12);
  // Guarantee one of each class, fill the rest from everything, then shuffle (Fisher-Yates).
  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < size) chars.push(pick(ALL));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export type PasswordStrength = 'Weak' | 'Fair' | 'Strong';

export function passwordStrength(password: string): PasswordStrength {
  if (password.length < MIN_PASSWORD_LENGTH) return 'Weak';
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (password.length >= 12 && classes >= 3) return 'Strong';
  return classes >= 2 ? 'Fair' : 'Weak';
}
