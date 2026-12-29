import { defaultTreeAdapter as tree, parseFragment, type DefaultTreeAdapterTypes } from 'parse5';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArticlePage } from '../../src/components/site/ArticlePage';
import { CategoryPage } from '../../src/components/site/CategoryPage';
import { HomePage } from '../../src/components/site/HomePage';
import { data, type Article, type ContentNode } from '../../src/data';
import { toCard } from '../../src/lib/article';
import { safeImageSource, safeLink } from '../../src/lib/safe-url';
import { GET } from '../../src/pages/rss.xml';
import { makeArticle } from './helpers';

const PAYLOADS = [
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  "' onmouseover='alert(1)",
  '</title></textarea></style></script><svg onload=alert(1)>',
  ']]><script>alert(1)</script>',
  '{{constructor.constructor("alert(1)")()}}',
  'javascript:alert(1)',
];

const image = { src: '/contoh/gambar-1.webp', alt: 'alt', caption: 'keterangan' };
const cover = { ...image, width: 16, height: 9 };
const text = (value: string, marks?: ContentNode['marks']) => ({ type: 'text', text: value, marks });
const link = (href: string) => text('tautan', [{ type: 'link', attrs: { href } }]);
const withContent = (...content: ContentNode[]) => ({ content: { type: 'doc', content } });
const p = (...content: ContentNode[]): ContentNode => ({ type: 'paragraph', content });

/** Setiap tempat yang bisa diisi teks, dengan cara menaruh teks itu di sana. */
const places: Record<string, (value: string) => Partial<Article>> = {
  id: (id) => ({ id }),
  title: (title) => ({ title }),
  slug: (slug) => ({ slug }),
  summary: (summary) => ({ summary }),
  author: (author) => ({ author }),
  'category.name': (name) => ({ category: { id: 'x', slug: 'x', name } }),
  'category.slug': (slug) => ({ category: { id: 'x', slug, name: 'X' } }),
  'cover.alt': (alt) => ({ cover: { ...cover, alt } }),
  'cover.caption': (caption) => ({ cover: { ...cover, caption } }),
  'content teks': (value) => withContent(p(text(value))),
  'content judul': (value) => withContent({ type: 'heading', content: [text(value)] }),
  'content kode': (value) => withContent({ type: 'codeBlock', content: [text(value)] }),
  'content alt': (alt) => withContent({ type: 'image', attrs: { ...image, alt } }),
  'content keterangan': (caption) => withContent({ type: 'image', attrs: { ...image, caption } }),
};

function pagesOf(article: Article): ReactNode[] {
  const { category } = article;
  const card = toCard(article);
  const categories = [category];
  return [
    <HomePage key="1" initial={{ categories, articles: [card] }} />,
    <ArticlePage key="2" slug={article.slug} initial={{ categories, article, related: [card] }} />,
    <CategoryPage key="3" slug={category.slug} initial={{ categories, category, articles: [card] }} />,
  ];
}

/** Daftar elemen dan nama atributnya. Teks yang menjadi elemen akan mengubah daftar ini. */
function skeleton(html: string) {
  const elements: string[] = [];
  const visit = (node: DefaultTreeAdapterTypes.Node) => {
    if (tree.isElementNode(node)) {
      elements.push([node.tagName, ...node.attrs.map(({ name }) => name)].join(' '));
      for (const { name, value } of node.attrs) {
        if (name === 'href') expect(safeLink(value), value).not.toBeNull();
        if (name === 'src') expect(safeImageSource(value), value).not.toBeNull();
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(visit);
  };
  visit(parseFragment(html));
  return elements;
}

const render = (article: Article) => pagesOf(article).map((page) => skeleton(renderToStaticMarkup(page)));

describe('sisipan skrip di setiap isian artikel', () => {
  it('memeriksa semua isian artikel', () => {
    const tested = new Set(Object.keys(places).map((place) => place.split(/[ .]/)[0]));
    // Sisanya bukan teks: tiga pilihan ya atau tidak, tanggal, dan angka dari sistem.
    const others = ['headline', 'pick', 'sample', 'publishedAt', 'minutes'];
    expect([...tested, ...others].sort()).toEqual(Object.keys(makeArticle(1)).sort());
  });

  it.each(Object.entries(places))('%s hanya tampil sebagai teks', (_place, put) => {
    const normal = render(makeArticle(1, put('biasa')));
    for (const payload of PAYLOADS) {
      expect(render(makeArticle(1, put(payload))), payload).toEqual(normal);
    }
  });

  it.each([
    ...PAYLOADS,
    '//situs-lain.com/a.webp',
    '/\\situs-lain.com/a.webp',
    '/\t/situs-lain.com/a.webp',
    'data:text/html,<script>alert(1)</script>',
  ])('alamat berbahaya tidak pernah sampai ke halaman: %j', (value) => {
    const plain = makeArticle(1, withContent(p(text('tautan'))));
    const images = { ...image, src: value };
    const poisoned = withContent(p(link(value)), { type: 'image', attrs: images });
    expect(render({ ...plain, ...poisoned })).toEqual(render(plain));

    // Tanpa gambar utama, satu-satunya gambar yang tersisa adalah logo di kaki halaman.
    const countImages = (cover: Article['cover']) =>
      render({ ...plain, cover }).map((page) => page.filter((item) => /^img\b/.test(item)).length);
    expect(countImages({ ...cover, src: value })).toEqual(countImages(null));
  });

  it('isian lain di dalam JSON tidak bisa menambah elemen atau atribut', () => {
    const [bad = ''] = PAYLOADS;
    const attrs = { onclick: bad, style: bad, level: bad, start: bad, language: bad };
    const poisoned = withContent(
      { type: bad, attrs, content: [p(text('a', [{ type: bad, attrs }]))] },
      { type: 'heading', attrs, content: [text('b')] },
      { type: 'image', attrs: { ...image, ...attrs, width: bad, height: bad, alt: { bad } } },
    );
    const plain = withContent(
      p(text('a')),
      { type: 'heading', content: [text('b')] },
      { type: 'image', attrs: image },
    );
    expect(render(makeArticle(1, poisoned))).toEqual(render(makeArticle(1, plain)));
  });
});

describe('sisipan skrip di RSS', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(PAYLOADS)('%s hanya menjadi teks', async (payload) => {
    const category = { id: 'x', slug: 'x', name: payload };
    const article = makeArticle(1, { title: payload, summary: payload, slug: payload, category });
    vi.spyOn(data, 'listPublished').mockResolvedValue([toCard(article)]);
    const url = new URL('http://localhost/rss.xml');
    const xml = await (await GET({ url } as Parameters<typeof GET>[0])).text();
    expect(xml.match(/<item>/g)).toHaveLength(1);
    expect(xml).not.toMatch(/<(script|img|svg)|]]>/);
  });
});
