import { useFresh } from '../../lib/hooks';
import { loadFallback, type FallbackData } from '../../lib/page-data';
import { ArticleScreen } from './ArticlePage';
import { CategoryScreen } from './CategoryPage';
import { MissingScreen } from './MissingScreen';

/**
 * Isi 404.html. Artikel dan rubrik yang dibuat setelah build belum punya berkas
 * HTML sendiri, jadi hosting statis mengirim halaman ini untuk alamatnya.
 */
export function NotFoundPage({ initial }: { initial: FallbackData }) {
  const { kind, page } = useFresh(initial, loadCurrentPath);
  if (kind === 'article') return <ArticleScreen page={page} />;
  if (kind === 'category') return <CategoryScreen page={page} />;
  return <MissingScreen page={page} />;
}

const loadCurrentPath = () => loadFallback(location.pathname);
