import { createClient } from '@supabase/supabase-js';
import { PROJECT } from './project';
import { API_URL } from './read';

/** Dimuat hanya oleh dashboard, lewat import() di source.ts. */
export const client = createClient(API_URL, PROJECT.key, {
  auth: { storageKey: 'verba:login', detectSessionInUrl: false },
});
