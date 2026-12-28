import { describe, expect, it } from 'vitest';
import { demoSource } from '../../src/data/demo/source';
import { composeHome, ENOUGH_FOR_UNIQUE, type HomeLayout } from '../../src/lib/compose-home';
import { categories, makeArticles } from './helpers';

function shownIds(layout: HomeLayout): string[] {
  return [
    ...(layout.lead ? [layout.lead] : []),
    ...layout.side,
    ...layout.latest,
    ...layout.picks,
    ...layout.blocks.flatMap((block) => block.articles),
  ].map((article) => article.id);
}

const sizes = (layout: HomeLayout) => ({
  lead: layout.lead ? 1 : 0,
  side: layout.side.length,
  latest: layout.latest.length,
  picks: layout.picks.length,
  blocks: layout.blocks.map((block) => block.articles.length),
});

describe('composeHome', () => {
  it('memberi halaman kosong saat belum ada artikel', () => {
    expect(composeHome([], categories)).toEqual({
      lead: null,
      side: [],
      latest: [],
      picks: [],
      blocks: [],
    });
  });

  it.each([
    [1, { side: 0, latest: 0 }],
    [3, { side: 2, latest: 0 }],
    [5, { side: 4, latest: 0 }],
    [6, { side: 2, latest: 3 }],
    [7, { side: 3, latest: 3 }],
  ])('menampilkan %i artikel tepat sekali', (count, expected) => {
    const layout = composeHome(
      makeArticles(count, () => ({ pick: true })),
      categories,
    );
    expect(sizes(layout)).toEqual({ lead: 1, picks: 0, blocks: [], ...expected });
    expect(new Set(shownIds(layout)).size).toBe(count);
    expect(shownIds(layout)).toHaveLength(count);
  });

  it('menyusun 8 artikel contoh persis seperti referensi', async () => {
    const layout = composeHome(await demoSource.listPublished(), categories);
    const slugs = (articles: { slug: string }[]) => articles.map((article) => article.slug);

    expect(layout.lead?.slug).toBe('sekolah-mengajari-kita-menjawab');
    expect(slugs(layout.side)).toEqual([
      'kode-buatan-ai-perlu-pembaca-manusia',
      'langit-bandung-cepat-mendung',
      'uang-saku-inflasi-dan-batagor',
      'belajar-cpp-dari-pesan-galat',
    ]);
    expect(slugs(layout.latest)).toEqual([
      'klub-sekolah-bukan-pabrik-sertifikat',
      'sungai-kecil-menyimpan-data',
      'apa-yang-dijual-warung-kopi',
    ]);
    expect(slugs(layout.picks)).toEqual([
      'langit-bandung-cepat-mendung',
      'belajar-cpp-dari-pesan-galat',
      'sungai-kecil-menyimpan-data',
    ]);
    expect(layout.blocks.map((block) => [block.category.name, ...slugs(block.articles)])).toEqual([
      ['Teknologi', 'kode-buatan-ai-perlu-pembaca-manusia', 'belajar-cpp-dari-pesan-galat'],
      ['Sains', 'langit-bandung-cepat-mendung', 'sungai-kecil-menyimpan-data'],
      ['Ekonomi', 'uang-saku-inflasi-dan-batagor', 'apa-yang-dijual-warung-kopi'],
    ]);
  });

  it('mengisi semua bagian tanpa mengulang saat ada 20 artikel', () => {
    const layout = composeHome(
      makeArticles(20, (number) => ({ pick: number <= 6 })),
      categories,
    );
    expect(sizes(layout)).toEqual({ lead: 1, side: 4, latest: 3, picks: 3, blocks: [2, 2, 2] });
    expect(new Set(shownIds(layout)).size).toBe(shownIds(layout).length);
  });

  it('tidak pernah mengulang artikel mulai jumlah yang cukup, apa pun sebaran rubriknya', () => {
    for (let count = ENOUGH_FOR_UNIQUE; count <= 60; count += 1) {
      for (const spread of [1, 2, 3, 4, 7]) {
        const articles = makeArticles(count, (number) => ({
          category: categories[Math.floor(number / spread) % (spread % 4 || 4)] ?? categories[0],
          pick: number % spread === 0,
          headline: number === spread,
        }));
        const ids = shownIds(composeHome(articles, categories));
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it('mengulang seperlunya saat artikel 8 sampai 16, tetapi tidak di dalam satu bagian', () => {
    for (let count = 8; count < ENOUGH_FOR_UNIQUE; count += 1) {
      const layout = composeHome(
        makeArticles(count, (number) => ({ pick: number % 2 === 0 })),
        categories,
      );
      const main = [layout.lead, ...layout.side, ...layout.latest].map((article) => article?.id);
      expect(new Set(main).size).toBe(8);
      expect(layout.picks.some((article) => article.id === layout.lead?.id)).toBe(false);
      for (const { articles } of layout.blocks) {
        expect(new Set(articles.map((article) => article.id)).size).toBe(articles.length);
      }
    }
  });

  it('tidak menampilkan satu kolom rubrik sendirian', () => {
    const [only] = categories;
    const articles = makeArticles(20, () => ({ category: only }));
    const layout = composeHome(articles, categories);
    expect(layout.blocks).toEqual([]);
    expect(layout.latest).toHaveLength(6);
    expect(new Set(shownIds(layout)).size).toBe(shownIds(layout).length);
  });

  it('memakai headline terbaru, atau artikel terbaru bila tidak ada headline', () => {
    expect(composeHome(makeArticles(5), categories).lead?.id).toBe('a1');
    const flagged = makeArticles(5, (number) => ({ headline: number >= 3 }));
    expect(composeHome(flagged, categories).lead?.id).toBe('a3');
  });
});
