/** Isi artikel, bentuknya sama dengan JSON yang dihasilkan TipTap. */
export interface ContentNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: ContentMark[];
  content?: ContentNode[];
}

export interface ContentMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Picture {
  src: string;
  width: number;
  height: number;
}

export interface Cover extends Picture {
  alt: string;
  caption: string;
}

/** Bagian artikel yang diubah penulis di editor. */
export interface ArticleFields {
  title: string;
  slug: string;
  summary: string;
  categoryId: string;
  cover: Cover | null;
  content: ContentNode;
  headline: boolean;
  pick: boolean;
  /** Artikel contoh diberi label "Contoh" di situs. */
  sample: boolean;
}

/**
 * Artikel seperti yang dilihat dashboard. Autosave hanya menyentuh `draft`,
 * pembaca hanya melihat `live`. Karena itu suntingan setengah jadi pada artikel
 * yang sudah terbit tidak pernah bocor ke situs.
 */
export interface ArticleRecord {
  id: string;
  draft: ArticleFields;
  editedAt: string;
  live: { fields: ArticleFields; publishedAt: string } | null;
}

/** Artikel terbit untuk daftar dan kartu, tanpa isi lengkapnya. */
export interface ArticleCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: Category;
  cover: Cover | null;
  headline: boolean;
  pick: boolean;
  sample: boolean;
  publishedAt: string;
}

export interface Article extends ArticleCard {
  content: ContentNode;
}

/** Kesalahan yang pesannya boleh langsung ditampilkan kepada pengguna. */
export class DataError extends Error {
  override name = 'DataError';
}

export type Access = 'admin' | 'not-admin' | 'signed-out';

export interface Auth {
  check(): Promise<Access>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Sesi berakhir, sengaja atau tidak. Mengembalikan fungsi berhenti. */
  onSignedOut(listener: () => void): () => void;
}

/**
 * Kontrak antara situs dan tempat penyimpanan. Data asli ada di Supabase. Mode
 * demo memenuhi kontrak yang sama dengan IndexedDB, dan dipakai oleh test.
 */
export interface DataSource {
  /** `demo` menampilkan label "Mode demo" di dashboard. */
  readonly mode: 'demo' | 'live';

  /* Dibaca halaman publik, saat build maupun di browser. */

  listCategories(): Promise<Category[]>;
  /** Artikel terbit, terbaru lebih dulu. */
  listPublished(): Promise<ArticleCard[]>;
  getPublished(slug: string): Promise<Article | null>;
  searchPublished(query: string): Promise<ArticleCard[]>;

  /** Benar bila data sekarang bisa berbeda dari HTML hasil build. */
  changedSinceBuild(): boolean;
  /**
   * Kunci localStorage yang hanya ada bila `changedSinceBuild()` benar. Dibaca
   * skrip kecil di BaseLayout sebelum halaman digambar.
   */
  readonly changeKey: string | null;
  /** Dipanggil saat data berubah dari tab lain. Mengembalikan fungsi berhenti. */
  onChange(listener: () => void): () => void;

  /* Dipakai dashboard. */

  listRecords(): Promise<ArticleRecord[]>;
  getRecord(id: string): Promise<ArticleRecord | null>;
  /** `id` null berarti artikel baru. */
  saveDraft(id: string | null, fields: ArticleFields): Promise<ArticleRecord>;
  publish(id: string): Promise<ArticleRecord>;
  unpublish(id: string): Promise<ArticleRecord>;
  removeArticle(id: string): Promise<void>;

  addCategory(name: string): Promise<Category>;
  renameCategory(id: string, name: string): Promise<Category>;
  /** Artikel di rubrik ini dipindahkan ke `moveToId` sebelum rubriknya dihapus. */
  removeCategory(id: string, moveToId: string | null): Promise<void>;

  /** Menyimpan gambar dan mengembalikan alamat yang bisa langsung dipakai `<img>`. */
  uploadImage(file: File): Promise<Picture>;

  /** Alamat gambar yang sudah bisa dilihat sekarang, sebelum situs dibangun ulang. */
  pictureNow?(src: string): string;
  /** Meminta situs dibangun ulang supaya pembaca melihat perubahan terbaru. */
  updateSite?(): Promise<void>;
  /** Bila ada, dashboard baru terbuka setelah admin masuk. */
  readonly auth?: Auth;

  /** Hanya ada di mode demo: kembali ke artikel contoh. */
  reset?(): Promise<void>;
}
