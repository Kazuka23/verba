/**
 * Satu-satunya pintu data. Halaman publik dan dashboard mengimpor dari sini
 * saja, dan aturan itu dijaga ESLint.
 *
 * Pindah ke Supabase: buat `src/data/supabase/source.ts` yang memenuhi
 * `DataSource`, lalu ganti nilai `data` di bawah. Berkas lain tidak perlu diubah.
 */
import { demoSource } from './demo/source';
import type { DataSource } from './types';

export const data: DataSource = demoSource;

export { PICTURE_TYPES } from './picture';
export { DataError } from './types';
export type * from './types';
