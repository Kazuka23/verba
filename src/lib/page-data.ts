import { data, type Article, type ArticleCard, type Category } from '../data';
import { pickRelated } from './related';
import { parsePublicPath } from './routes';

/*
 * Pemuat isi tiap halaman publik. Dipanggil dua kali dengan cara yang sama:
 * saat build oleh berkas .astro, dan di browser oleh useFresh.
 */

export interface HomeData {
  categories: Category[];
  articles: ArticleCard[];
}

export interface ArticleData {
  categories: Category[];
  article: Article | null;
  related: ArticleCard[];
}

export interface CategoryData {
  categories: Category[];
  category: Category | null;
  articles: ArticleCard[];
}

export interface ShellData {
  categories: Category[];
}

/** Halaman 404 juga menampilkan artikel dan rubrik yang dibuat setelah build. */
export type FallbackData =
  | { kind: 'article'; page: ArticleData }
  | { kind: 'category'; page: CategoryData }
  | { kind: 'missing'; page: ShellData };

export async function loadHome(): Promise<HomeData> {
  const [categories, articles] = await Promise.all([data.listCategories(), data.listPublished()]);
  return { categories, articles };
}

export async function loadArticle(slug: string): Promise<ArticleData> {
  const [categories, article, others] = await Promise.all([
    data.listCategories(),
    data.getPublished(slug),
    data.listPublished(),
  ]);
  return { categories, article, related: article ? pickRelated(article, others) : [] };
}

export async function loadCategory(slug: string): Promise<CategoryData> {
  const { categories, articles } = await loadHome();
  const category = categories.find((item) => item.slug === slug) ?? null;
  return {
    categories,
    category,
    articles: articles.filter((article) => article.category.id === category?.id),
  };
}

export async function loadShell(): Promise<ShellData> {
  return { categories: await data.listCategories() };
}

export async function loadFallback(pathname: string): Promise<FallbackData> {
  const target = parsePublicPath(pathname);
  if (target?.kind === 'article') {
    const page = await loadArticle(target.slug);
    if (page.article) return { kind: 'article', page };
  }
  if (target?.kind === 'category') {
    const page = await loadCategory(target.slug);
    if (page.category) return { kind: 'category', page };
  }
  return { kind: 'missing', page: await loadShell() };
}
