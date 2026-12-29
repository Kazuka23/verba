import type { Cover } from '../data';

const UPLOADED = /^\/gambar\/([0-9a-f-]{36})\.(?:webp|jpg|png)$/;

/** Ukuran yang dipakai WhatsApp, Instagram, dan sejenisnya untuk pratinjau tautan. */
export const SHARE_SIZE = { width: 1200, height: 630 };

/**
 * Gambar untuk pratinjau tautan. Versi JPG dari gambar utama dibuat saat build
 * oleh published-pictures.ts, karena tidak semua aplikasi bisa membaca WebP.
 */
export function shareImage(cover: Cover | null | undefined): string {
  const id = UPLOADED.exec(cover?.src ?? '')?.[1];
  return id ? `/bagikan/${id}.jpg` : '/bagikan.png';
}
