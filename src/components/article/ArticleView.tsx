import type { Article, ArticleCard } from '../../data';
import { FONTS, knownValue } from '../../lib/formats';
import { longDate } from '../../lib/dates';
import { routes } from '../../lib/routes';
import { Cover } from '../ui/Cover';
import { ArticleContent } from './ArticleContent';
import { ArticleMeta } from './ArticleMeta';
import styles from './ArticleView.module.css';
import prose from './prose.module.css';
import { SampleTag } from './sample';
import { ShareButton } from './ShareButton';

interface Props {
  article: Article;
  related?: ArticleCard[];
  /** Pratinjau memakai tampilan yang sama, tetapi belum punya alamat untuk dibagikan. */
  preview?: boolean;
}

/** Satu artikel lengkap. Dipakai halaman publik dan pratinjau dashboard. */
export function ArticleView({ article, related = [], preview = false }: Props) {
  return (
    <>
      <article data-font={knownValue(FONTS, article.content.attrs?.font)}>
        <header className={styles.head}>
          {/* Pratinjau bisa dibuka sebelum rubriknya dipilih. */}
          <a
            className={styles.category}
            href={article.category.slug ? routes.category(article.category.slug) : undefined}
          >
            {article.category.name}
          </a>
          <SampleTag article={article} />
          <h1>{article.title || 'Tanpa judul'}</h1>
          {article.summary && <p className={styles.summary}>{article.summary}</p>}
          <div className={styles.byline}>
            <p>
              <strong>{article.author}</strong>
              <span className={styles.facts}>
                <time dateTime={article.publishedAt}>{longDate(article.publishedAt)}</time>
                <span>{article.minutes} menit baca</span>
              </span>
            </p>
            <ShareButton title={article.title} disabled={preview} />
          </div>
        </header>
        {article.cover && (
          <figure className={styles.hero}>
            <Cover cover={article.cover} alt={article.cover.alt} priority />
            {article.cover.caption && <figcaption>{article.cover.caption}</figcaption>}
          </figure>
        )}
        <div className={prose.prose}>
          <ArticleContent doc={article.content} />
        </div>
      </article>
      {related.length > 0 && (
        <section className={styles.related}>
          <h2>Baca juga</h2>
          <div className={styles.cards}>
            {related.map((other) => (
              <a key={other.id} href={routes.article(other.slug)}>
                <Cover cover={other.cover} />
                <h3>{other.title}</h3>
                <ArticleMeta article={other} />
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
