// Supaya lint dan editor mengenal CSS Modules sebelum Astro pernah dijalankan.
/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** `demo` memakai artikel contoh tanpa server. */
  readonly PUBLIC_VERBA_DATA?: string;
  /** Hanya untuk test. */
  readonly PUBLIC_SUPABASE_URL?: string;
}
