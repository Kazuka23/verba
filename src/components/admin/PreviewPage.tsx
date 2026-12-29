import { data } from '../../data';
import { buildArticle } from '../../lib/article';
import { routes } from '../../lib/routes';
import { ArticleView } from '../article/ArticleView';
import page from '../site/page.module.css';
import { SiteLayout } from '../site/SiteLayout';
import { AdminGate } from './AdminGate';
import { useLoaded } from './use-loaded';

const NO_CATEGORY = { id: '', name: 'Tanpa rubrik', slug: '' };

async function loadPreview() {
  const id = new URLSearchParams(location.search).get('id');
  const [record, categories] = await Promise.all([
    id ? data.getRecord(id) : null,
    data.listCategories(),
  ]);
  if (!record) return { article: null, categories };
  const { draft, live } = record;
  const category = categories.find((item) => item.id === draft.categoryId) ?? NO_CATEGORY;
  const publishedAt = live?.publishedAt ?? new Date().toISOString();
  return { article: buildArticle(record.id, draft, publishedAt, category, record.author), categories };
}

/** Draft dengan tampilan persis seperti halaman artikel. */
export const PreviewPage = () => (
  <AdminGate>
    <Preview />
  </AdminGate>
);

function Preview() {
  const { value, error } = useLoaded(loadPreview);
  const article = value?.article;
  const back = article ? routes.adminEditor(article.id) : routes.admin;

  return (
    <SiteLayout
      categories={value?.categories ?? []}
      current={article?.category.id ?? null}
      notice={
        <>
          {data.mode === 'demo' && 'Mode demo. '}
          Ini pratinjau draft, belum terlihat oleh pembaca.{' '}
          <a href={back}>{article ? 'Kembali ke editor' : 'Kembali ke dashboard'}</a>
        </>
      }
    >
      {article ? (
        <ArticleView article={article} preview />
      ) : (
        <section className={page.page}>
          <p className={page.intro}>
            {error ?? (value ? 'Artikel ini tidak ada. Mungkin sudah dihapus.' : 'Memuat pratinjau')}
          </p>
        </section>
      )}
    </SiteLayout>
  );
}
