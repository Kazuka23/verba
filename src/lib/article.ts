import type { Article, ArticleCard, ArticleFields, ArticleRecord, Category } from '../data';
import { emptyContent } from './content';

/** Menggabungkan isian penulis dengan rubriknya menjadi artikel siap tampil. */
export function buildArticle(
  id: string,
  fields: ArticleFields,
  publishedAt: string,
  category: Category,
): Article {
  return {
    id,
    slug: fields.slug,
    title: fields.title,
    summary: fields.summary,
    category: { id: category.id, name: category.name, slug: category.slug },
    cover: fields.cover,
    headline: fields.headline,
    pick: fields.pick,
    sample: fields.sample,
    publishedAt,
    content: fields.content,
  };
}

export function toCard({ content, ...card }: Article): ArticleCard {
  return card;
}

export const emptyFields: ArticleFields = {
  title: '',
  slug: '',
  summary: '',
  categoryId: '',
  cover: null,
  content: emptyContent,
  headline: false,
  pick: false,
  sample: false,
};

/** Benar bila draft berbeda dari versi yang sedang dilihat pembaca. */
export function hasUnpublishedChanges(record: ArticleRecord): boolean {
  return record.live !== null && !sameFields(record.draft, record.live.fields);
}

export function sameFields(a: ArticleFields, b: ArticleFields): boolean {
  return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
}

/** Urutan kunci dibuat tetap supaya perbandingan tidak bergantung pada cara objek dibuat. */
function sorted(fields: ArticleFields) {
  return Object.entries(fields).sort(([a], [b]) => a.localeCompare(b));
}
