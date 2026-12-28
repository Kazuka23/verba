/**
 * Satu-satunya pintu data. Halaman publik dan dashboard mengimpor dari sini
 * saja, dan aturan itu dijaga ESLint.
 *
 * Biasanya data berasal dari Supabase. `npm run build:demo` memakai artikel
 * contoh tanpa server, lihat .env.demo.
 */
import { demoSource } from './demo/source';
import { supabaseSource } from './supabase/source';
import type { DataSource } from './types';

export const data: DataSource =
  import.meta.env.PUBLIC_VERBA_DATA === 'demo' ? demoSource : supabaseSource;

export { PICTURE_TYPES } from './picture';
export { DataError } from './types';
export type * from './types';
