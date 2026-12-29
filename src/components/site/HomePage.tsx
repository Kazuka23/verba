import { useMemo } from 'react';
import type { ArticleCard } from '../../data';
import { composeHome, type HomeBlock, type HomeLayout } from '../../lib/compose-home';
import { useFresh } from '../../lib/hooks';
import { loadHome, type HomeData } from '../../lib/page-data';
import { routes } from '../../lib/routes';
import { ArticleMeta } from '../article/ArticleMeta';
import { ArticleRows } from '../article/ArticleRows';
import { Cover } from '../ui/Cover';
import styles from './HomePage.module.css';
import { PageMessage } from './PageMessage';
import { SiteLayout } from './SiteLayout';

export function HomePage({ initial }: { initial: HomeData }) {
  const { categories, articles } = useFresh(initial, loadHome);
  const layout = useMemo(() => composeHome(articles, categories), [articles, categories]);

  return (
    <SiteLayout categories={categories} current="home" articles={articles}>
      {layout.lead ? (
        <HomeSections layout={layout} lead={layout.lead} />
      ) : (
        <PageMessage title="Belum ada artikel">
          Artikel yang sudah terbit akan tampil di halaman ini.
        </PageMessage>
      )}
    </SiteLayout>
  );
}

function HomeSections({ layout, lead }: { layout: HomeLayout; lead: ArticleCard }) {
  const { side, latest, picks, blocks } = layout;
  return (
    <>
      <section className={side.length > 0 ? styles.front : styles.solo}>
        <Lead article={lead} />
        {side.length > 0 && <SideList articles={side} />}
      </section>
      {latest.length > 0 && (
        <div className={picks.length > 0 ? styles.columns : styles.band}>
          <section>
            <h2 className={styles.label}>Terbaru</h2>
            <ArticleRows articles={latest} />
          </section>
          {picks.length > 0 && <Picks articles={picks} />}
        </div>
      )}
      {blocks.length > 0 && <Blocks blocks={blocks} />}
    </>
  );
}

function Lead({ article }: { article: ArticleCard }) {
  const href = routes.article(article.slug);
  return (
    <article className={styles.lead}>
      {/* Tautan gambar mengulang tautan judul, jadi dilewati pembaca layar dan tombol Tab. */}
      <a href={href} tabIndex={-1} aria-hidden="true">
        <Cover cover={article.cover} priority />
      </a>
      <div>
        <h1>
          <a href={href}>{article.title}</a>
        </h1>
        {article.summary && <p className={styles.summary}>{article.summary}</p>}
        <ArticleMeta article={article} />
      </div>
    </article>
  );
}

function SideList({ articles }: { articles: ArticleCard[] }) {
  // Satu atau dua artikel terlalu pendek di samping headline, jadi semuanya diberi gambar.
  const withCover = articles.length <= 2 ? articles.length : 1;
  return (
    <ul className={styles.side}>
      {articles.map((article, index) => (
        <li key={article.id}>
          <a href={routes.article(article.slug)}>
            {index < withCover && <Cover cover={article.cover} priority />}
            <h2>{article.title}</h2>
            <ArticleMeta article={article} />
          </a>
        </li>
      ))}
    </ul>
  );
}

function Picks({ articles }: { articles: ArticleCard[] }) {
  return (
    <aside className={styles.picks}>
      <h2 className={styles.label}>Pilihan penulis</h2>
      <ul>
        {articles.map((article) => (
          <li key={article.id}>
            <a href={routes.article(article.slug)}>
              <h3>{article.title}</h3>
              <ArticleMeta article={article} />
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Blocks({ blocks }: { blocks: HomeBlock[] }) {
  return (
    <div className={blocks.length === 2 ? styles.pair : styles.blocks}>
      {blocks.map(({ category, articles }) => (
        <section key={category.id} className={styles.block}>
          <h2 className={styles.label}>{category.name}</h2>
          {articles.map((article, index) => (
            <a key={article.id} href={routes.article(article.slug)}>
              {index === 0 && <Cover cover={article.cover} />}
              <h3>{article.title}</h3>
              <ArticleMeta article={article} showCategory={false} />
            </a>
          ))}
        </section>
      ))}
    </div>
  );
}
