/**
 * Alamat project Supabase "verba". Keduanya memang publik: yang menentukan siapa
 * boleh membaca dan menulis adalah aturan di database, lihat supabase/migrations.
 * Jangan pernah menaruh secret key atau service_role key di sini.
 */
export const PROJECT = {
  url: 'https://olpkvvumubwexbrgjxxn.supabase.co',
  key: 'sb_publishable_CJ-lvaoeF4KNMQkmtDC67g_pvOuYnlA',
} as const;

export const BUCKET = 'article-images';
/** Alamat gambar di situs. Berkasnya disalin dari Supabase saat build. */
export const PICTURE_PATH = '/gambar/';

/** Alamat gambar di penyimpanan Supabase. */
export const storedPicture = (url: string, name: string) =>
  `${url}/storage/v1/object/public/${BUCKET}/${name}`;
