import type { ArticleCard } from '../../data';
import { shortDate } from '../../lib/dates';
import styles from './ArticleMeta.module.css';
import { SampleTag } from './sample';

interface Props {
  article: ArticleCard;
  /** Matikan di dalam kolom rubrik, karena nama rubriknya sudah jadi judul kolom. */
  showCategory?: boolean;
}

export function ArticleMeta({ article, showCategory = true }: Props) {
  return (
    <p className={styles.meta}>
      {showCategory && <b>{article.category.name}</b>}
      <time dateTime={article.publishedAt}>{shortDate(article.publishedAt)}</time>
      <span className={styles.minutes}>{article.minutes} menit baca</span>
      <SampleTag article={article} />
    </p>
  );
}
