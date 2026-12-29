import type { Article, ArticleFields, Category, ContentNode } from '../../src/data';

export const categories: Category[] = ['Opini', 'Teknologi', 'Sains', 'Ekonomi'].map((name) => ({
  id: name.toLowerCase(),
  name,
  slug: name.toLowerCase(),
}));

export const paragraph = (text: string): ContentNode => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

/** Artikel terbit nomor 1 paling baru. Rubrik bergiliran kecuali ditentukan. */
export function makeArticle(number: number, overrides: Partial<Article> = {}): Article {
  const category = categories[(number - 1) % categories.length];
  if (!category) throw new Error('Rubrik contoh tidak lengkap');
  return {
    id: `a${number}`,
    slug: `artikel-${number}`,
    title: `Artikel ${number}`,
    summary: `Ringkasan ${number}`,
    category,
    author: 'Penulis Contoh',
    cover: null,
    headline: false,
    pick: false,
    sample: false,
    publishedAt: new Date(Date.UTC(2026, 11, 28) - number * 86_400_000).toISOString(),
    minutes: 1,
    content: paragraph(`Isi artikel ${number}`),
    ...overrides,
  };
}

export function makeArticles(count: number, change?: (number: number) => Partial<Article>) {
  return Array.from({ length: count }, (_, index) => makeArticle(index + 1, change?.(index + 1)));
}

export function makeFields(overrides: Partial<ArticleFields> = {}): ArticleFields {
  return {
    title: 'Judul baru',
    slug: 'judul-baru',
    summary: '',
    categoryId: 'opini',
    cover: null,
    content: paragraph('Isi baru'),
    headline: false,
    pick: false,
    sample: false,
    ...overrides,
  };
}
