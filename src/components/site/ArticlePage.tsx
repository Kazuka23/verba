import { useDocumentTitle, useFresh } from '../../lib/hooks';
import { loadArticle, type ArticleData } from '../../lib/page-data';
import { pageTitle } from '../../lib/titles';
import { ArticleView } from '../article/ArticleView';
import { MissingScreen } from './MissingScreen';
import { SiteLayout } from './SiteLayout';

export function ArticlePage({ slug, initial }: { slug: string; initial: ArticleData }) {
  return <ArticleScreen page={useFresh(initial, loadArticle, slug)} />;
}

export function ArticleScreen({ page }: { page: ArticleData }) {
  const { categories, article, related } = page;
  useDocumentTitle(pageTitle(article?.title ?? 'Halaman tidak ditemukan'));

  if (!article) return <MissingScreen page={page} />;
  return (
    <SiteLayout
      categories={categories}
      current={article.category.id}
      articles={[article, ...related]}
    >
      <ArticleView article={article} related={related} />
    </SiteLayout>
  );
}
