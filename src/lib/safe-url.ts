const LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const UPLOADED = /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i;

/**
 * Browser membaca "\" sebagai "/" dan membuang tab atau baris baru, jadi
 * "/\situs.com" sebenarnya membuka situs lain.
 */
const MISLEADING = /[\\\p{Cc}]/u;

/** Alamat pengganti, hanya untuk memeriksa apakah sebuah jalur tetap di situs ini. */
const THIS_SITE = 'https://situs-ini.invalid';

/** Mengembalikan alamat tautan yang aman, atau null untuk hal seperti javascript:. */
export function safeLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const link = value.trim();
  if (MISLEADING.test(link)) return null;
  if (link.startsWith('#')) return link;
  if (link.startsWith('/')) return isSitePath(link) ? link : null;
  return LINK_PROTOCOLS.has(parseUrl(link)?.protocol ?? '') ? link : null;
}

/** Gambar hanya boleh dari situs ini atau yang diunggah lewat editor. */
export function safeImageSource(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (UPLOADED.test(value)) return value;
  return !MISLEADING.test(value) && isSitePath(value) ? value : null;
}

/**
 * Merapikan alamat yang diketik penulis: "contoh.com" menjadi
 * "https://contoh.com", "nama@contoh.com" menjadi tautan surel.
 */
export function normalizeTypedLink(input: string): string | null {
  const text = input.trim();
  if (!text || /\s/.test(text) || MISLEADING.test(text)) return null;
  const direct = safeLink(text);
  if (direct) return direct;
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(text)) return `mailto:${text}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#].*)?$/i.test(text)) return `https://${text}`;
  return null;
}

function isSitePath(path: string): boolean {
  return path.startsWith('/') && parseUrl(path, THIS_SITE)?.origin === THIS_SITE;
}

function parseUrl(value: string, base?: string): URL | null {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}
