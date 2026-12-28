const LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/** Mengembalikan alamat tautan yang aman, atau null untuk hal seperti javascript:. */
export function safeLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const link = value.trim();
  if (/^(\/(?!\/)|#)/.test(link)) return link;
  try {
    return LINK_PROTOCOLS.has(new URL(link).protocol) ? link : null;
  } catch {
    return null;
  }
}

/** Gambar boleh dari situs ini, dari web, atau gambar yang tersimpan di browser. */
export function safeImageSource(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return /^(\/(?!\/)|https?:\/\/|data:image\/(jpeg|png|webp|gif);base64,)/i.test(value)
    ? value
    : null;
}

/**
 * Merapikan alamat yang diketik penulis: "contoh.com" menjadi
 * "https://contoh.com", "nama@contoh.com" menjadi tautan surel.
 */
export function normalizeTypedLink(input: string): string | null {
  const text = input.trim();
  if (!text || /\s/.test(text)) return null;
  const direct = safeLink(text);
  if (direct) return direct;
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(text)) return `mailto:${text}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#].*)?$/i.test(text)) return `https://${text}`;
  return null;
}
