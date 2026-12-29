import type { APIRoute } from 'astro';
import { loadHome } from '../lib/page-data';
import { routes } from '../lib/routes';

/** Daftar halaman untuk mesin pencari. Rubrik kosong dan dashboard tidak ikut. */
export const GET: APIRoute = async ({ site, url }) => {
  const { categories, articles } = await loadHome();
  const used = categories.filter(({ id }) => articles.some(({ category }) => category.id === id));
  const paths = [
    routes.home,
    ...used.map(({ slug }) => routes.category(slug)),
    ...articles.map(({ slug }) => routes.article(slug)),
  ];
  const entries = paths.map((path) => `<url><loc>${new URL(path, site ?? url).href}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`,
    { headers: { 'content-type': 'application/xml' } },
  );
};
