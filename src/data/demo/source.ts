import { buildArticle, toCard } from '../../lib/article';
import { findPublishProblems } from '../../lib/publish-check';
import { searchArticles } from '../../lib/search';
import { slugify, uniqueSlug } from '../../lib/slug';
import { preparePicture } from '../picture';
import {
  DataError,
  type Article,
  type ArticleRecord,
  type Category,
  type DataSource,
} from '../types';
import { SAMPLE_AUTHOR, sampleCategories, sampleRecords } from './samples';
import {
  CHANGE_KEY,
  clearMark,
  hasLocalData,
  markChanged,
  storedSampleCategories,
  withStore,
} from './store';

/**
 * Mode demo: semua data disimpan di IndexedDB browser ini. Selama belum ada
 * yang diubah, data dibaca langsung dari artikel contoh tanpa membuat database.
 */
export const demoSource: DataSource = {
  mode: 'demo',

  async listCategories() {
    return (await readAll()).categories;
  },

  async listPublished() {
    return (await readPublished()).map(toCard);
  },

  async getPublished(slug) {
    return (await readPublished()).find((article) => article.slug === slug) ?? null;
  },

  async searchPublished(query) {
    return searchArticles(await readPublished(), query).map(toCard);
  },

  changedSinceBuild: hasLocalData,
  changeKey: CHANGE_KEY,

  onChange(listener) {
    const onStorage = (event: StorageEvent) => {
      if (event.key === CHANGE_KEY || event.key === null) listener();
    };
    // Tombol kembali bisa memunculkan halaman lama dari memori browser.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) listener();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
    };
  },

  async listRecords() {
    return (await readAll()).records;
  },

  async getRecord(id) {
    return (await readAll()).records.find((record) => record.id === id) ?? null;
  },

  saveDraft(id, fields) {
    return write(async (database) => {
      const transaction = database.transaction('articles', 'readwrite');
      const existing = id ? existingRecord(await transaction.store.get(id)) : null;
      const record: ArticleRecord = {
        id: existing?.id ?? createId(),
        author: existing?.author ?? SAMPLE_AUTHOR,
        draft: fields,
        editedAt: new Date().toISOString(),
        live: existing?.live ?? null,
      };
      await transaction.store.put(record);
      await transaction.done;
      return record;
    });
  },

  publish(id) {
    return write(async (database) => {
      const transaction = database.transaction(['articles', 'categories'], 'readwrite');
      const articles = transaction.objectStore('articles');
      const all = await articles.getAll();
      const categories = await transaction.objectStore('categories').getAll();
      const record = existingRecord(all.find((item) => item.id === id));
      const others = all.filter((item) => item.id !== id);

      const [problem] = findPublishProblems(record.draft, others, categories);
      if (problem) throw new DataError(problem.message);

      const publishedAt = record.live?.publishedAt ?? new Date().toISOString();
      const published = { ...record, live: { fields: record.draft, publishedAt } };
      await articles.put(published);
      if (published.draft.headline) {
        // Situs hanya punya satu headline, jadi yang lama dilepas.
        for (const other of others) {
          if (!other.live?.fields.headline) continue;
          await articles.put({
            ...other,
            draft: { ...other.draft, headline: false },
            live: { ...other.live, fields: { ...other.live.fields, headline: false } },
          });
        }
      }
      await transaction.done;
      return published;
    });
  },

  unpublish(id) {
    return write(async (database) => {
      const transaction = database.transaction('articles', 'readwrite');
      const record = existingRecord(await transaction.store.get(id));
      const withdrawn = { ...record, live: null };
      await transaction.store.put(withdrawn);
      await transaction.done;
      return withdrawn;
    });
  },

  removeArticle(id) {
    return write((database) => database.delete('articles', id));
  },

  addCategory(name) {
    return write(async (database) => {
      const transaction = database.transaction('categories', 'readwrite');
      const all = await transaction.store.getAll();
      const cleanName = availableName(name, all);
      const category = {
        id: createId(),
        name: cleanName,
        slug: uniqueSlug(
          slugify(cleanName) || 'rubrik',
          all.map((item) => item.slug),
        ),
        position: Math.max(-1, ...all.map((item) => item.position)) + 1,
      };
      await transaction.store.put(category);
      await transaction.done;
      return category;
    });
  },

  renameCategory(id, name) {
    return write(async (database) => {
      const transaction = database.transaction('categories', 'readwrite');
      const all = await transaction.store.getAll();
      const category = all.find((item) => item.id === id);
      if (!category) throw new DataError('Rubrik ini sudah tidak ada.');
      const others = all.filter((item) => item.id !== id);
      // Alamat rubrik sengaja tetap, supaya tautan lama tidak putus.
      const renamed = { ...category, name: availableName(name, others) };
      await transaction.store.put(renamed);
      await transaction.done;
      return renamed;
    });
  },

  removeCategory(id, moveToId) {
    return write(async (database) => {
      const transaction = database.transaction(['articles', 'categories'], 'readwrite');
      const categories = transaction.objectStore('categories');
      const articles = transaction.objectStore('articles');
      const all = await categories.getAll();
      if (all.length <= 1) throw new DataError('Situs butuh paling sedikit satu rubrik.');

      const inUse = (await articles.getAll()).filter(
        (record) => record.draft.categoryId === id || record.live?.fields.categoryId === id,
      );
      const target = all.find((item) => item.id === moveToId && item.id !== id);
      if (inUse.length > 0 && !target) {
        throw new DataError('Pilih rubrik tujuan untuk artikel di rubrik ini.');
      }
      for (const record of inUse) {
        if (target) await articles.put(moveRecord(record, id, target.id));
      }
      await categories.delete(id);
      await transaction.done;
    });
  },

  async uploadImage(file) {
    const { blob, width, height } = await preparePicture(file);
    return { src: await toDataUrl(blob), width, height };
  },

  async reset() {
    await withStore(async (database) => {
      const transaction = database.transaction(['articles', 'categories'], 'readwrite');
      const articles = transaction.objectStore('articles');
      const categories = transaction.objectStore('categories');
      await Promise.all([articles.clear(), categories.clear()]);
      for (const record of sampleRecords()) await articles.put(record);
      for (const category of storedSampleCategories()) await categories.put(category);
      await transaction.done;
    });
    clearMark();
  },
};

type Work<T> = Parameters<typeof withStore<T>>[0];

/** Menulis, lalu menandai bahwa data browser ini sudah berbeda dari hasil build. */
async function write<T>(work: Work<T>): Promise<T> {
  const result = await withStore(work);
  markChanged();
  return result;
}

async function readAll(): Promise<{ records: ArticleRecord[]; categories: Category[] }> {
  if (!hasLocalData()) return { records: sampleRecords(), categories: sampleCategories };
  return withStore(async (database) => {
    const transaction = database.transaction(['articles', 'categories']);
    const [records, categories] = await Promise.all([
      transaction.objectStore('articles').getAll(),
      transaction.objectStore('categories').getAll(),
    ]);
    categories.sort((a, b) => a.position - b.position);
    return { records, categories };
  });
}

async function readPublished(): Promise<Article[]> {
  const { records, categories } = await readAll();
  return records
    .flatMap((record) => {
      if (!record.live) return [];
      const { fields, publishedAt } = record.live;
      const category = categories.find((item) => item.id === fields.categoryId);
      return category ? [buildArticle(record.id, fields, publishedAt, category, record.author)] : [];
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

function existingRecord(record: ArticleRecord | undefined): ArticleRecord {
  if (!record) throw new DataError('Artikel ini sudah dihapus.');
  return record;
}

function availableName(name: string, others: Category[]): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) throw new DataError('Nama rubrik belum diisi.');
  if (others.some((item) => item.name.toLowerCase() === clean.toLowerCase())) {
    throw new DataError(`Rubrik “${clean}” sudah ada.`);
  }
  return clean;
}

function moveRecord(record: ArticleRecord, fromId: string, toId: string): ArticleRecord {
  const move = <T extends { categoryId: string }>(fields: T): T =>
    fields.categoryId === fromId ? { ...fields, categoryId: toId } : fields;
  return {
    ...record,
    draft: move(record.draft),
    live: record.live && { ...record.live, fields: move(record.live.fields) },
  };
}

/** crypto.randomUUID tidak tersedia saat situs dibuka lewat http biasa di jaringan lokal. */
function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new DataError('Gambar ini gagal disimpan. Coba lagi.'));
    reader.readAsDataURL(blob);
  });
}
