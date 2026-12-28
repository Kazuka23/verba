import { createContext, useContext } from 'react';
import type { ArticleCard } from '../../data';
import styles from './sample.module.css';

/** Benar bila satu halaman memuat artikel contoh sekaligus artikel asli. */
export const MixedSamples = createContext(false);

export function isMixed(articles: ArticleCard[]): boolean {
  const samples = articles.filter((article) => article.sample).length;
  return samples > 0 && samples < articles.length;
}

/** Kalimat untuk pita atas, atau null bila tidak ada artikel contoh. */
export function sampleNotice(articles: ArticleCard[]): string | null {
  if (isMixed(articles)) return 'Sebagian artikel di halaman ini adalah contoh';
  return articles.some((article) => article.sample)
    ? 'Semua artikel di halaman ini adalah contoh'
    : null;
}

/** Label per artikel, hanya perlu saat pita atas tidak bisa mewakili semuanya. */
export function SampleTag({ article }: { article: ArticleCard }) {
  const mixed = useContext(MixedSamples);
  return mixed && article.sample ? <span className={styles.tag}>Contoh</span> : null;
}
