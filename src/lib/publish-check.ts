import type { ArticleFields, ArticleRecord, Category } from '../data';
import { hasOutsideImage, isEmptyContent } from './content';
import { safeImageSource } from './safe-url';

export interface PublishProblem {
  field: 'title' | 'content' | 'cover' | 'slug' | 'category';
  message: string;
}

const OUTSIDE = 'berasal dari situs lain. Hapus, lalu unggah gambarnya dari perangkat Anda.';
const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Hal yang harus dibereskan sebelum artikel boleh terbit. Kosong berarti siap. */
export function findPublishProblems(
  fields: ArticleFields,
  others: ArticleRecord[],
  categories: Category[],
): PublishProblem[] {
  const problems: PublishProblem[] = [];

  if (!fields.title.trim()) {
    problems.push({ field: 'title', message: 'Judul belum diisi.' });
  }
  if (isEmptyContent(fields.content)) {
    problems.push({ field: 'content', message: 'Isi artikel masih kosong.' });
  } else if (hasOutsideImage(fields.content)) {
    problems.push({ field: 'content', message: `Ada gambar di isi artikel ${OUTSIDE}` });
  }
  if (fields.cover && !safeImageSource(fields.cover.src)) {
    problems.push({ field: 'cover', message: `Gambar utama ${OUTSIDE}` });
  }
  if (!categories.some((category) => category.id === fields.categoryId)) {
    problems.push({ field: 'category', message: 'Rubrik belum dipilih.' });
  }
  if (!VALID_SLUG.test(fields.slug)) {
    problems.push({ field: 'slug', message: 'Alamat artikel belum diisi.' });
  } else if (others.some((other) => usesSlug(other, fields.slug))) {
    problems.push({ field: 'slug', message: 'Alamat artikel sudah dipakai artikel lain.' });
  }
  return problems;
}

function usesSlug(record: ArticleRecord, slug: string): boolean {
  return record.draft.slug === slug || record.live?.fields.slug === slug;
}
