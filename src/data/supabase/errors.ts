import { DataError } from '../types';
import { OFFLINE } from './read';

export interface ApiError {
  message: string;
  code?: string;
  status?: number;
}

export const SIGNED_OUT = 'Sesi Anda sudah berakhir. Masuk lagi, lalu coba sekali lagi.';

/** Aturan database yang bisa dilanggar tulisan biasa, dan cara membereskannya. */
const RULES: Record<string, string> = {
  _title: 'Judul harus diisi dan paling panjang 200 huruf.',
  _summary: 'Ringkasan paling panjang 500 huruf.',
  articles_slug_key: 'Alamat artikel sudah dipakai artikel lain.',
  articles_slug: 'Alamat artikel hanya boleh berisi huruf kecil, angka, dan tanda hubung.',
  drafts_slug: 'Alamat artikel paling panjang 100 huruf.',
  _cover: 'Gambar utama tidak bisa dipakai. Unggah ulang gambarnya.',
  drafts_content: 'Artikel ini terlalu panjang.',
  articles_content:
    'Isi artikel memuat tautan, gambar, atau bagian yang tidak diizinkan. Periksa lagi, terutama yang ditempel dari tempat lain.',
  categories_name_key: 'Rubrik dengan nama itu sudah ada.',
  categories_name: 'Nama rubrik harus diisi dan paling panjang 40 huruf.',
  categories_slug: 'Nama rubrik ini tidak bisa dijadikan alamat. Coba nama lain.',
  last_category: 'Situs butuh paling sedikit satu rubrik.',
  draft_missing: 'Artikel ini sudah dihapus.',
};

/** Menerjemahkan jawaban Supabase menjadi pesan yang bisa langsung ditampilkan. */
export function explain(error: ApiError): Error {
  const { code = '', message, status } = error;
  if (code === 'PGRST116') return new DataError('Artikel atau rubrik ini sudah dihapus.');
  if (code === '23503') return new DataError('Pilih rubrik tujuan untuk artikel di rubrik ini.');
  if (code === '23502') return new DataError('Rubrik belum dipilih.');
  // Masih masuk, tetapi perannya tidak cukup. Masuk ulang tidak akan membantu.
  if (code === '42501' && status === 403) {
    return new DataError('Akun Anda tidak punya izin untuk melakukan ini.');
  }
  if (code === '42501' || code.startsWith('PGRST30') || status === 401 || status === 403) {
    return new DataError(SIGNED_OUT);
  }
  // Nama yang lebih panjang diperiksa dulu: "articles_slug_key" memuat "articles_slug".
  const rule = Object.keys(RULES)
    .sort((a, b) => b.length - a.length)
    .find((name) => message.includes(name));
  if (rule) return new DataError(RULES[rule] ?? message);
  if (/fetch|network|load failed/i.test(message)) return new DataError(OFFLINE);
  return new Error(message, { cause: error });
}
