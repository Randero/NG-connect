import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// This campaign site has its OWN Supabase project. Never reuse another campaign's keys.
// Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (the public "anon" key only).
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const backendConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

if (!backendConfigured) {
  console.warn('Backend not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Running in front-end demo mode.');
}

// Without env vars we point at an unreachable placeholder so the front end still renders
// (sign-in, sign-up and forms will show errors) and nothing can touch any real database.
export const supabase = createClient<Database>(
  SUPABASE_URL || 'https://backend-not-configured.invalid',
  SUPABASE_PUBLISHABLE_KEY || 'not-configured',
  {
    auth: {
      storage: localStorage,
      persistSession: true,
      autoRefreshToken: true,
    },
  }
);
