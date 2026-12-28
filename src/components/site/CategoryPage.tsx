import { useDocumentTitle, useFresh } from '../../lib/hooks';
import { loadCategory, type CategoryData } from '../../lib/page-data';
import { pageTitle } from '../../lib/titles';
import { ArticleRows } from '../article/ArticleRows';
import { MissingScreen } from './MissingScreen';
import styles from './page.module.css';
import { SiteLayout } from './SiteLayout';

export function CategoryPage({ slug, initial }: { slug: string; initial: CategoryData }) {
  return <CategoryScreen page={useFresh(initial, loadCategory, slug)} />;
}

export function CategoryScreen({ page }: { page: CategoryData }) {
  const { categories, category, articles } = page;
  useDocumentTitle(pageTitle(category?.name ?? 'Halaman tidak ditemukan'));

  if (!category) return <MissingScreen page={page} />;
  return (
    <SiteLayout categories={categories} current={category.id} articles={articles}>
      <section className={styles.page}>
        <h1>{category.name}</h1>
        {articles.length > 0 ? (
          <div className={styles.list}>
            <ArticleRows articles={articles} heading="h2" showCategory={false} />
          </div>
        ) : (
          <p className={styles.intro}>Belum ada artikel di rubrik ini.</p>
        )}
      </section>
    </SiteLayout>
  );
}
