import { toCard } from '../../lib/article';
import { searchArticles } from '../../lib/search';
import { slugify, uniqueSlug } from '../../lib/slug';
import { preparePicture } from '../picture';
import {
  DataError,
  type ArticleFields,
  type ArticleRecord,
  type Category,
  type DataSource,
  type Member,
} from '../types';
import { explain, SIGNED_OUT, type ApiError } from './errors';
import { BUCKET, PICTURE_PATH, storedPicture } from './project';
import { API_URL, readArticles, readCategories } from './read';

/** Kolom yang sama-sama dimiliki tabel `drafts` dan `articles`. */
interface FieldRow {
  title: string;
  slug: string;
  summary: string;
  category_id: string | null;
  cover: ArticleFields['cover'];
  content: ArticleFields['content'];
  headline: boolean;
  pick: boolean;
}

interface DraftRow extends FieldRow {
  id: string;
  edited_at: string;
  author: { name: string };
  live: (FieldRow & { published_at: string }) | null;
}

const RECORD = '*, author:authors(name), live:articles(*)';

const connect = async () => (await import('./client')).client;

/** Memberi tahu tab dashboard lain di browser ini. */
const channel = typeof window === 'undefined' ? null : new BroadcastChannel('verba');

/**
 * Data asli di Supabase. Halaman pembaca hanya memakainya saat build, jadi situs
 * tetap terbuka walaupun Supabase sedang mati. Dashboard memakainya langsung.
 */
export const supabaseSource: DataSource = {
  mode: 'live',

  listCategories: readCategories,

  async listPublished() {
    return (await readArticles()).map(toCard);
  },

  async getPublished(slug) {
    return (await readArticles()).find((article) => article.slug === slug) ?? null;
  },

  async searchPublished(query) {
    return searchArticles(await readArticles(), query).map(toCard);
  },

  // Perubahan masuk ke situs lewat build ulang, bukan lewat browser pembaca.
  changedSinceBuild: () => false,
  changeKey: null,

  onChange(listener) {
    // Artikel bisa saja baru diubah dari perangkat lain.
    const onReturn = () => {
      if (document.visibilityState === 'visible') listener();
    };
    channel?.addEventListener('message', listener);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      channel?.removeEventListener('message', listener);
      document.removeEventListener('visibilitychange', onReturn);
    };
  },

  async listRecords() {
    const client = await connect();
    const rows = take(await client.from('drafts').select(RECORD).order('edited_at'));
    return (rows as DraftRow[]).map(toRecord);
  },

  getRecord: readRecord,

  async saveDraft(id, fields) {
    const client = await connect();
    const drafts = client.from('drafts');
    const row = toRow(fields);
    const query = id ? drafts.update(row).eq('id', id) : drafts.insert(row);
    const saved = take(await query.select(RECORD).single());
    announce();
    return toRecord(saved as DraftRow);
  },

  async publish(id) {
    const client = await connect();
    take(await client.rpc('publish_article', { article_id: id }));
    announce();
    return requireRecord(id);
  },

  async unpublish(id) {
    const client = await connect();
    take(await client.from('articles').delete().eq('id', id));
    announce();
    return requireRecord(id);
  },

  async removeArticle(id) {
    const client = await connect();
    // Versi terbitnya ikut terhapus oleh database.
    take(await client.from('drafts').delete().eq('id', id));
    announce();
  },

  async addCategory(name) {
    const client = await connect();
    const all = await readCategories();
    const cleanName = tidy(name);
    const slug = uniqueSlug(
      slugify(cleanName) || 'rubrik',
      all.map((category) => category.slug),
    );
    const row = { name: cleanName, slug, position: all.length };
    const saved = take(await client.from('categories').insert(row).select('id, name, slug').single());
    announce();
    return saved as Category;
  },

  async renameCategory(id, name) {
    const client = await connect();
    // Alamat rubrik sengaja tetap, supaya tautan lama tidak putus.
    const query = client.from('categories').update({ name: tidy(name) }).eq('id', id);
    const saved = take(await query.select('id, name, slug').single());
    announce();
    return saved as Category;
  },

  async removeCategory(id, moveToId) {
    const client = await connect();
    take(await client.rpc('remove_category', { category_id: id, move_to: moveToId }));
    announce();
  },

  async uploadImage(file) {
    const { blob, width, height } = await preparePicture(file);
    const name = `${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
    const client = await connect();
    const { error } = await client.storage
      .from(BUCKET)
      .upload(name, blob, { contentType: blob.type, cacheControl: '31536000' });
    if (error) throw explain(error);
    return { src: PICTURE_PATH + name, width, height };
  },

  pictureNow: (src) =>
    src.startsWith(PICTURE_PATH) ? storedPicture(API_URL, src.slice(PICTURE_PATH.length)) : src,

  async updateSite() {
    const client = await connect();
    const result: { error: unknown } = await client.functions.invoke('publish-site', {
      method: 'POST',
    });
    if (!result.error) return;
    const response = (result.error as { context?: unknown }).context;
    const code =
      response instanceof Response
        ? ((await response.json().catch(() => ({}))) as { code?: string }).code
        : undefined;
    throw new DataError(
      code === 'no_hook'
        ? 'Alamat Deploy Hook Cloudflare belum disimpan di Supabase.'
        : 'Cloudflare belum bisa dihubungi.',
    );
  },

  auth: {
    async check() {
      const client = await connect();
      const { data } = await client.auth.getSession();
      if (!data.session) return 'signed-out';
      const result = await client.rpc('my_profile');
      if (result.status === 401) return 'signed-out';
      return (take(result) as Member | null) ?? 'not-member';
    },

    async signIn(email, password) {
      const client = await connect();
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (!error) return;
      if (error.code === 'invalid_credentials') throw new DataError('Email atau password salah.');
      if (error.status === 429) {
        throw new DataError('Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.');
      }
      if (error.code === 'email_not_confirmed') {
        throw new DataError('Email akun ini belum dikonfirmasi di Supabase.');
      }
      throw explain({ message: error.message });
    },

    async changePassword(current, next) {
      const client = await connect();
      const { data } = await client.auth.getSession();
      const email = data.session?.user.email;
      if (!email) throw new DataError(SIGNED_OUT);
      // Masuk ulang membuktikan bahwa yang mengganti memang pemilik akunnya.
      const check = await client.auth.signInWithPassword({ email, password: current });
      if (check.error?.code === 'invalid_credentials') {
        throw new DataError('Password yang sekarang salah.');
      }
      const { error } = check.error
        ? check
        : await client.auth.updateUser({ password: next, current_password: current });
      if (error?.code === 'same_password') {
        throw new DataError('Password baru harus berbeda dari yang sekarang.');
      }
      if (error?.code === 'weak_password') {
        throw new DataError('Password baru terlalu mudah ditebak. Buat yang lebih panjang.');
      }
      if (error?.status === 429) {
        throw new DataError('Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.');
      }
      if (error) throw explain({ message: error.message });
      await client.auth.signOut({ scope: 'others' });
    },

    signOut,

    onSignedOut(listener) {
      let stop: (() => void) | null = null;
      let stopped = false;
      void connect().then((client) => {
        if (stopped) return;
        const { data } = client.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') listener();
        });
        stop = () => data.subscription.unsubscribe();
      });
      return () => {
        stopped = true;
        stop?.();
      };
    },
  },
};

/** Hanya perangkat ini. Sesi tetap dihapus walaupun jaringan sedang mati. */
async function signOut(): Promise<void> {
  const client = await connect();
  await client.auth.signOut({ scope: 'local' });
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function readRecord(id: string): Promise<ArticleRecord | null> {
  if (!UUID.test(id)) return null;
  const client = await connect();
  const row = take(await client.from('drafts').select(RECORD).eq('id', id).maybeSingle());
  return row ? toRecord(row as DraftRow) : null;
}

async function requireRecord(id: string): Promise<ArticleRecord> {
  const record = await readRecord(id);
  if (!record) throw new DataError('Artikel ini sudah dihapus.');
  return record;
}

interface Result {
  data: unknown;
  error: ApiError | null;
  status?: number;
}

function take({ data, error, status }: Result): unknown {
  if (!error) return data;
  const cause = explain({ code: error.code, message: error.message, status });
  // Memunculkan formulir masuk. Tulisan di baliknya tetap ada.
  if (cause.message === SIGNED_OUT) void signOut();
  throw cause;
}

function announce(): void {
  channel?.postMessage('changed');
}

function tidy(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) throw new DataError('Nama rubrik belum diisi.');
  return clean;
}

function toRecord({ live, author, ...draft }: DraftRow): ArticleRecord {
  return {
    id: draft.id,
    author: author.name,
    draft: toFields(draft),
    editedAt: draft.edited_at,
    live: live && { fields: toFields(live), publishedAt: live.published_at },
  };
}

function toFields(row: FieldRow): ArticleFields {
  return {
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    categoryId: row.category_id ?? '',
    cover: row.cover,
    content: row.content,
    headline: row.headline,
    pick: row.pick,
    sample: false,
  };
}

function toRow(fields: ArticleFields): FieldRow {
  return {
    title: fields.title,
    slug: fields.slug,
    summary: fields.summary,
    category_id: fields.categoryId || null,
    cover: fields.cover,
    content: fields.content,
    headline: fields.headline,
    pick: fields.pick,
  };
}
