import type { Article } from '../data';
import { contentToText } from './content';

/** Huruf kecil, tanpa aksen, spasi dirapikan. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Artikel yang memuat semua kata pencarian di judul, rubrik, ringkasan, atau
 * isi. Yang cocok di judul tampil lebih dulu, sisanya mengikuti urutan masukan.
 */
export function searchArticles<T extends Article>(articles: T[], query: string): T[] {
  const words = normalize(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];

  return articles
    .map((article) => {
      const title = normalize(article.title);
      const rest = normalize(
        [article.category.name, article.summary, contentToText(article.content)].join(' '),
      );
      const inTitle = words.filter((word) => title.includes(word)).length;
      const found = words.every((word) => title.includes(word) || rest.includes(word));
      return { article, inTitle, found };
    })
    .filter((result) => result.found)
    .sort((a, b) => b.inTitle - a.inTitle)
    .map((result) => result.article);
}
