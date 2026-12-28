import type { ArticleCard } from '../../data';
import { routes } from '../../lib/routes';
import { Cover } from '../ui/Cover';
import { ArticleMeta } from './ArticleMeta';
import styles from './ArticleRows.module.css';

interface Props {
  articles: ArticleCard[];
  heading?: 'h2' | 'h3';
  showCategory?: boolean;
}

/** Daftar mendatar: teks di kiri, gambar kecil di kanan. */
export function ArticleRows({ articles, heading: Heading = 'h3', showCategory }: Props) {
  return (
    <ul>
      {articles.map((article) => (
        <li key={article.id} className={styles.row}>
          <a href={routes.article(article.slug)}>
            <div>
              <Heading>{article.title}</Heading>
              {article.summary && <p className={styles.summary}>{article.summary}</p>}
              <ArticleMeta article={article} showCategory={showCategory} />
            </div>
            <Cover cover={article.cover} />
          </a>
        </li>
      ))}
    </ul>
  );
}
