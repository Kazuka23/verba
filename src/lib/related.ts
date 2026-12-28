import type { ArticleCard } from '../data';

const COMMON_WORDS = new Set([
  'agar',
  'akan',
  'atau',
  'bukan',
  'cara',
  'dari',
  'dengan',
  'juga',
  'kami',
  'kita',
  'lebih',
  'pada',
  'tetap',
  'tidak',
  'untuk',
  'yang',
]);

function titleWords(title: string): Set<string> {
  const words = title.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
  return new Set(words.filter((word) => !COMMON_WORDS.has(word)));
}

/**
 * Isi "Baca juga". Rubrik yang sama paling diutamakan, lalu judul yang berbagi
 * kata, lalu yang terbaru. Artikel serubrik ditampilkan lebih dulu.
 *
 * `others` harus sudah urut dari yang terbaru.
 */
export function pickRelated(
  article: ArticleCard,
  others: ArticleCard[],
  limit = 3,
): ArticleCard[] {
  const words = titleWords(article.title);
  const sameCategory = (other: ArticleCard) => other.category.id === article.category.id;
  const score = (other: ArticleCard) => {
    const shared = [...titleWords(other.title)].filter((word) => words.has(word)).length;
    return shared + (sameCategory(other) ? 10 : 0);
  };

  const chosen = new Set(
    others
      .filter((other) => other.id !== article.id)
      .map((other) => ({ other, score: score(other) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((entry) => entry.other),
  );
  const inOrder = others.filter((other) => chosen.has(other));
  return [
    ...inOrder.filter(sameCategory),
    ...inOrder.filter((other) => !sameCategory(other)),
  ];
}
