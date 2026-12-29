import type { Article, ArticleCard, ArticleFields, ArticleRecord, Category } from '../data';
import { emptyContent, readingMinutes } from './content';

/** Menggabungkan isian penulis dengan rubriknya menjadi artikel siap tampil. */
export function buildArticle(
  id: string,
  fields: ArticleFields,
  publishedAt: string,
  category: Category,
  author: string,
): Article {
  return {
    id,
    slug: fields.slug,
    title: fields.title,
    summary: fields.summary,
    category: { id: category.id, name: category.name, slug: category.slug },
    author,
    cover: fields.cover,
    headline: fields.headline,
    pick: fields.pick,
    sample: fields.sample,
    publishedAt,
    minutes: readingMinutes(fields.content),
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
  return sameJson(a, b);
}

/** Database mengurutkan ulang kunci objek, jadi urutannya tidak ikut dibandingkan. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left).filter((key) => left[key] !== undefined);
  return (
    keys.length === Object.keys(right).filter((key) => right[key] !== undefined).length &&
    keys.every((key) => sameJson(left[key], right[key]))
  );
}
