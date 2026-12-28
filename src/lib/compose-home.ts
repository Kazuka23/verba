import type { ArticleCard, Category } from '../data';

export interface HomeBlock {
  category: Category;
  articles: ArticleCard[];
}

export interface HomeLayout {
  lead: ArticleCard | null;
  side: ArticleCard[];
  latest: ArticleCard[];
  picks: ArticleCard[];
  blocks: HomeBlock[];
}

const SIDE = 4;
const LATEST = 3;
const PICKS = 3;
const BLOCKS = 3;
const PER_BLOCK = 2;

/** Sebelum jumlah ini, bagian atas dan "Terbaru" sudah memuat semua artikel. */
const FULL_PAGE = 1 + SIDE + LATEST;
/** Mulai jumlah ini, setiap bagian terisi tanpa mengulang satu artikel pun. */
export const ENOUGH_FOR_UNIQUE = FULL_PAGE + PICKS + BLOCKS * PER_BLOCK;

/**
 * Membagi artikel ke bagian-bagian halaman depan.
 *
 * - Kurang dari 8: hanya bagian atas dan "Terbaru", tanpa pengulangan.
 * - 8 sampai 16: seperti desain referensi. "Pilihan penulis" dan kolom rubrik
 *   mendahulukan artikel yang belum tampil, lalu boleh mengulang.
 * - 17 ke atas: tidak ada artikel yang tampil dua kali.
 *
 * `articles` harus sudah urut dari yang terbaru.
 */
export function composeHome(articles: ArticleCard[], categories: Category[]): HomeLayout {
  const lead = articles.find((article) => article.headline) ?? articles[0] ?? null;
  const rest = articles.filter((article) => article !== lead);

  if (articles.length < FULL_PAGE) {
    return { lead, ...splitSmall(rest), picks: [], blocks: [] };
  }

  const unique = articles.length >= ENOUGH_FOR_UNIQUE;
  const flagged = rest.filter((article) => article.pick);

  // Kalau artikel cukup, pilihan penulis dipesan dulu agar tidak muncul lagi di atas.
  const reserved = unique ? flagged.slice(0, PICKS) : [];
  const stream = without(rest, reserved);
  const side = stream.slice(0, SIDE);
  const latest = stream.slice(SIDE, SIDE + LATEST);
  const shown = new Set([lead, ...reserved, ...side, ...latest]);

  const picks = unique ? reserved : preferUnseen(flagged, shown, PICKS);
  for (const article of picks) shown.add(article);

  const blocks: HomeBlock[] = [];
  for (const category of leadCategoryLast(categories, lead)) {
    if (blocks.length === BLOCKS) break;
    const own = rest.filter((article) => article.category.id === category.id);
    const pool = unique ? own.filter((article) => !shown.has(article)) : own;
    const chosen = preferUnseen(pool, shown, PER_BLOCK);
    if (chosen.length === 0) continue;
    for (const article of chosen) shown.add(article);
    blocks.push({ category, articles: chosen });
  }

  // Satu kolom rubrik sendirian terlihat janggal. Isinya lebih baik masuk "Terbaru".
  if (blocks.length < 2) {
    const more = without(stream, [...side, ...latest, ...picks]).slice(0, LATEST);
    return { lead, side, latest: [...latest, ...more], picks, blocks: [] };
  }
  return { lead, side, latest, picks, blocks };
}

/** 2 sampai 7 artikel: isi bagian atas dulu, dan jangan sisakan "Terbaru" yang ganjil. */
function splitSmall(rest: ArticleCard[]): Pick<HomeLayout, 'side' | 'latest'> {
  const sideCount = rest.length > SIDE ? rest.length - LATEST : rest.length;
  return { side: rest.slice(0, sideCount), latest: rest.slice(sideCount) };
}

function without(articles: ArticleCard[], excluded: ArticleCard[]): ArticleCard[] {
  return articles.filter((article) => !excluded.includes(article));
}

/** Mengambil yang belum tampil dulu, hasilnya tetap urut dari yang terbaru. */
function preferUnseen(
  articles: ArticleCard[],
  shown: ReadonlySet<ArticleCard | null>,
  limit: number,
): ArticleCard[] {
  const unseenFirst = [
    ...articles.filter((article) => !shown.has(article)),
    ...articles.filter((article) => shown.has(article)),
  ];
  const chosen = unseenFirst.slice(0, limit);
  return articles.filter((article) => chosen.includes(article));
}

/** Rubrik headline sudah terwakili di bagian atas, jadi kolomnya paling akhir. */
function leadCategoryLast(categories: Category[], lead: ArticleCard | null): Category[] {
  const isLead = (category: Category) => category.id === lead?.category.id;
  return [...categories.filter((c) => !isLead(c)), ...categories.filter(isLead)];
}
