import { readingMinutes } from '../../lib/content';
import type { Article, Category, ContentNode, Cover } from '../types';
import { DataError } from '../types';
import { PROJECT } from './project';

/** Hanya test yang menggantinya, dengan server tiruan. */
export const API_URL: string = import.meta.env.PUBLIC_SUPABASE_URL ?? PROJECT.url;

export const OFFLINE = 'Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.';

/** Satu baris tabel `articles`, beserta rubriknya. */
export interface ArticleRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  cover: Cover | null;
  content: ContentNode;
  headline: boolean;
  pick: boolean;
  published_at: string;
  category: Category;
  author: { name: string };
}

const ARTICLES =
  'articles?select=id,slug,title,summary,cover,content,headline,pick,published_at,' +
  'category:categories(id,name,slug),author:authors(name)&order=published_at.desc';
const CATEGORIES = 'categories?select=id,name,slug&order=position,name';

/*
 * Bacaan publik. Tidak memakai supabase-js supaya halaman pembaca tetap ringan,
 * dan karena yang boleh terbaca tanpa login memang hanya dua tabel ini.
 */

export const readArticles = () => cached(ARTICLES, async () => (await read<ArticleRow>(ARTICLES)).map(toArticle));
export const readCategories = () => cached(CATEGORIES, () => read<Category>(CATEGORIES));

export function toArticle({ published_at, author, ...row }: ArticleRow): Article {
  return { ...row, author: author.name, sample: false, publishedAt: published_at, minutes: readingMinutes(row.content) };
}

async function read<T>(path: string): Promise<T[]> {
  // Saat build, gangguan jaringan sesaat tidak perlu menggagalkan semuanya.
  const attempts = import.meta.env.SSR ? 4 : 1;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(`${API_URL}/rest/v1/${path}`, {
        headers: { apikey: PROJECT.key },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(`Supabase menjawab ${response.status}`);
      return (await response.json()) as T[];
    } catch (error) {
      if (attempt >= attempts) {
        // Build harus berhenti di sini. Situs lama tetap online, dan itu lebih
        // baik daripada menerbitkan situs kosong.
        throw import.meta.env.SSR
          ? new Error('Artikel tidak bisa diambil dari Supabase.', { cause: error })
          : new DataError(OFFLINE);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

const memory = new Map<string, Promise<unknown>>();

/** Satu build memakai satu salinan data, jadi semua halaman isinya sama. */
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!import.meta.env.SSR || !import.meta.env.PROD) return load();
  const known = memory.get(key) as Promise<T> | undefined;
  const result = known ?? load();
  memory.set(key, result);
  return result;
}
