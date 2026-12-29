/** Semua alamat halaman dibuat di sini, supaya tautan tidak ditulis tangan. */
export const routes = {
  home: '/',
  article: (slug: string) => `/artikel/${slug}/`,
  category: (slug: string) => `/rubrik/${slug}/`,
  search: '/cari/',
  rss: '/rss.xml',

  admin: '/admin/',
  adminEditor: (id?: string) => (id ? `/admin/editor/?id=${id}` : '/admin/editor/'),
  adminPreview: (id: string) => `/admin/pratinjau/?id=${id}`,
  adminCategories: '/admin/rubrik/',
  adminAccount: '/admin/akun/',
};

/** Mengenali alamat artikel atau rubrik yang belum punya berkas HTML sendiri. */
export function parsePublicPath(
  pathname: string,
): { kind: 'article' | 'category'; slug: string } | null {
  const [section, slug, ...rest] = pathname.split('/').filter(Boolean);
  if (!slug || rest.length > 0) return null;
  if (section === 'artikel') return { kind: 'article', slug };
  if (section === 'rubrik') return { kind: 'category', slug };
  return null;
}
