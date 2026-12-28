import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { data } from '../data';
import { routes } from '../lib/routes';
import { SITE_NAME } from '../lib/titles';

export const GET: APIRoute = async ({ site, url }) => {
  const articles = await data.listPublished();
  return rss({
    title: SITE_NAME,
    description: 'Tulisan Syaban Ibrahim tentang opini, teknologi, sains, dan ekonomi.',
    site: site ?? url.origin,
    customData: '<language>id</language>',
    items: articles.map((article) => ({
      title: article.sample ? `[Contoh] ${article.title}` : article.title,
      description: article.summary,
      link: routes.article(article.slug),
      pubDate: new Date(article.publishedAt),
      categories: [article.category.name],
    })),
  });
};
