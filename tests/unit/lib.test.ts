import { describe, expect, it } from 'vitest';
import { demoSource } from '../../src/data/demo/source';
import { contentToText, describeArticle, isEmptyContent, trimContent } from '../../src/lib/content';
import { fullDate, longDate, relativeDay, savedTime, shortDate } from '../../src/lib/dates';
import { findPublishProblems } from '../../src/lib/publish-check';
import { pickRelated } from '../../src/lib/related';
import { parsePublicPath } from '../../src/lib/routes';
import { normalizeTypedLink, safeImageSource, safeLink } from '../../src/lib/safe-url';
import { searchArticles } from '../../src/lib/search';
import { slugify, uniqueSlug } from '../../src/lib/slug';
import { categories, makeArticle, makeFields, paragraph } from './helpers';

describe('tanggal', () => {
  it('memakai bahasa Indonesia dan WIB', () => {
    expect(shortDate('2026-12-28T01:00:00Z')).toBe('28 Des 2026');
    expect(longDate('2026-08-17T03:00:00Z')).toBe('17 Agustus 2026');
    expect(shortDate('2026-08-17T03:00:00Z')).toBe('17 Agu 2026');
    expect(fullDate(new Date('2026-12-28T01:00:00Z'))).toBe('Senin, 28 Desember 2026');
    // Pukul 17.30 UTC sudah lewat tengah malam di Jakarta.
    expect(shortDate('2026-12-31T17:30:00Z')).toBe('1 Jan 2027');
  });

  it('menyebut hari ini dan kemarin menurut WIB', () => {
    const now = new Date('2026-12-28T18:00:00Z'); // 29 Des 01.00 WIB
    expect(relativeDay('2026-12-28T17:00:00Z', now)).toBe('Hari ini');
    expect(relativeDay('2026-12-28T16:59:00Z', now)).toBe('Kemarin');
    expect(relativeDay('2026-12-20T05:00:00Z', now)).toBe('20 Des 2026');
  });

  it('menulis waktu simpan terakhir', () => {
    const now = new Date(2026, 11, 28, 21, 0);
    expect(savedTime(new Date(2026, 11, 28, 20, 5).toISOString(), now)).toBe('20.05');
    expect(savedTime('2026-12-27T03:00:00Z', new Date('2026-12-28T03:00:00Z'))).toBe('kemarin');
    expect(savedTime('2026-12-20T03:00:00Z', new Date('2026-12-28T03:00:00Z'))).toBe('20 Des 2026');
  });
});

describe('alamat', () => {
  it.each([
    ['Belajar C++ dari pesan galat', 'belajar-cpp-dari-pesan-galat'],
    ['  Sains & Teknologi!  ', 'sains-dan-teknologi'],
    ['Café “Ibu” dibuka, Jum’at', 'cafe-ibu-dibuka-jumat'],
    ['???', ''],
  ])('mengubah %s', (title, slug) => {
    expect(slugify(title)).toBe(slug);
  });

  it('memotong judul panjang di batas kata', () => {
    const slug = slugify('kata '.repeat(40));
    expect(slug.length).toBeLessThanOrEqual(70);
    expect(slug.endsWith('kata')).toBe(true);
    expect(slugify('a'.repeat(100))).toHaveLength(70);
  });

  it('menambah angka bila sudah dipakai', () => {
    expect(uniqueSlug('baru', [])).toBe('baru');
    expect(uniqueSlug('baru', ['baru', 'baru-2'])).toBe('baru-3');
  });

  it('mengenali alamat artikel dan rubrik', () => {
    expect(parsePublicPath('/artikel/halo/')).toEqual({ kind: 'article', slug: 'halo' });
    expect(parsePublicPath('/rubrik/sains')).toEqual({ kind: 'category', slug: 'sains' });
    for (const path of ['/', '/artikel/', '/artikel/a/b/', '/lain/halo/']) {
      expect(parsePublicPath(path)).toBeNull();
    }
    // Alamat rusak tidak boleh membuat halaman 404 ikut rusak.
    expect(parsePublicPath('/artikel/%E0%A4%A')?.slug).toBe('%E0%A4%A');
  });
});

describe('tautan dan gambar', () => {
  it('menolak alamat yang bisa menjalankan skrip', () => {
    for (const unsafe of [
      'javascript:alert(1)',
      ' JavaScript:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:x',
      '//situs-lain.com',
      '///situs-lain.com',
      '/\\situs-lain.com',
      '\\\\situs-lain.com',
      '/\t/situs-lain.com',
      '/\n/situs-lain.com',
      '\t//situs-lain.com',
      '/\u0000/situs-lain.com',
      '/a\u0085b',
      'https:\\\\situs-lain.com',
      'https://contoh.com\\@situs-lain.com',
      'blob:https://contoh.com/1',
      'file:///C:/foto.png',
      '',
      null,
      42,
    ]) {
      expect(safeLink(unsafe), String(unsafe)).toBeNull();
      expect(safeImageSource(unsafe), String(unsafe)).toBeNull();
    }
    for (const outside of [
      'https://contoh.com/a.jpg',
      'http://contoh.com/a.jpg',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/gif;base64,AA==',
      'data:image/png;base64,AA=="><script>',
      'a.webp',
    ]) {
      expect(safeImageSource(outside), outside).toBeNull();
    }
  });

  it('menerima alamat biasa', () => {
    for (const safe of ['https://contoh.com/a?b=c#d', 'mailto:a@contoh.com', '/artikel/x/', '#a']) {
      expect(safeLink(safe)).toBe(safe);
    }
    for (const safe of ['/contoh/a.webp', 'data:image/webp;base64,AA==', 'data:image/png;base64,iVBORw0+/A']) {
      expect(safeImageSource(safe)).toBe(safe);
    }
  });

  it.each([
    ['contoh.com', 'https://contoh.com'],
    ['  www.contoh.com/a?b=c  ', 'https://www.contoh.com/a?b=c'],
    ['nama@contoh.com', 'mailto:nama@contoh.com'],
    ['http://contoh.com', 'http://contoh.com'],
    ['/artikel/x/', '/artikel/x/'],
    ['javascript:alert(1)', null],
    ['/\\situs-lain.com', null],
    ['contoh.com/\\x', null],
    ['contoh.com/\u0001', null],
    ['bukan alamat', null],
    ['kopi', null],
    ['', null],
  ])('merapikan alamat yang diketik: %s', (typed, link) => {
    expect(normalizeTypedLink(typed)).toBe(link);
  });
});

describe('isi artikel', () => {
  it('mengambil teks tanpa menyambung antarparagraf', () => {
    expect(
      contentToText({
        type: 'doc',
        content: [
          { type: 'heading', content: [{ type: 'text', text: 'Judul' }] },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'te' },
              { type: 'text', text: 'bal', marks: [{ type: 'bold' }] },
              { type: 'hardBreak' },
              { type: 'text', text: 'baris' },
            ],
          },
        ],
      }),
    ).toBe('Judul tebal baris');
  });

  it('menganggap spasi sebagai kosong, tetapi gambar sebagai isi', () => {
    expect(isEmptyContent({ type: 'doc' })).toBe(true);
    expect(isEmptyContent(paragraph('   '))).toBe(true);
    expect(isEmptyContent(paragraph('a'))).toBe(false);
    expect(isEmptyContent({ type: 'doc', content: [{ type: 'image' }] })).toBe(false);
  });

  it('membuang paragraf kosong hanya di akhir', () => {
    const empty = { type: 'paragraph' };
    const filled = { type: 'paragraph', content: [{ type: 'text', text: 'a' }] };
    expect(trimContent({ type: 'doc', content: [empty, filled, empty, empty] }).content).toEqual([
      empty,
      filled,
    ]);
  });
});

describe('pencarian', () => {
  const articles = [
    makeArticle(1, { title: 'Harga kopi', content: paragraph('Tentang warung') }),
    makeArticle(2, { title: 'Warung kopi', content: paragraph('Tentang harga') }),
    makeArticle(3, { title: 'Sungai', summary: 'Air dan Café', content: paragraph('jernih') }),
  ];

  it('mencari di judul, ringkasan, rubrik, dan isi tanpa peduli huruf besar atau aksen', () => {
    const ids = (query: string) => searchArticles(articles, query).map((article) => article.id);
    expect(ids('KOPI')).toEqual(['a1', 'a2']);
    expect(ids('cafe')).toEqual(['a3']);
    expect(ids('sains')).toEqual(['a3']);
    expect(ids('jernih')).toEqual(['a3']);
  });

  it('mendahulukan yang cocok di judul dan mewajibkan semua kata', () => {
    const ids = (query: string) => searchArticles(articles, query).map((article) => article.id);
    expect(ids('warung')).toEqual(['a2', 'a1']);
    expect(ids('warung jernih')).toEqual([]);
    expect(ids('   ')).toEqual([]);
  });
});

describe('Baca juga', () => {
  it('memilih artikel yang sama dengan referensi untuk artikel contoh pertama', async () => {
    const articles = await demoSource.listPublished();
    const [first] = articles;
    if (!first) throw new Error('Artikel contoh tidak ada');
    expect(pickRelated(first, articles).map((article) => article.slug)).toEqual([
      'klub-sekolah-bukan-pabrik-sertifikat',
      'kode-buatan-ai-perlu-pembaca-manusia',
      'sungai-kecil-menyimpan-data',
    ]);
  });

  it('tidak memuat artikel yang sedang dibaca', () => {
    const article = makeArticle(1);
    expect(pickRelated(article, [article])).toEqual([]);
  });
});

describe('syarat terbit', () => {
  const problems = (overrides: Parameters<typeof makeFields>[0]) =>
    findPublishProblems(makeFields(overrides), [], categories).map((problem) => problem.field);

  it('lolos bila judul, isi, rubrik, dan alamat lengkap', () => {
    expect(problems({})).toEqual([]);
  });

  it('menyebut semua yang kurang sekaligus', () => {
    expect(
      problems({ title: ' ', content: { type: 'doc' }, slug: '', categoryId: 'hilang' }),
    ).toEqual(['title', 'content', 'category', 'slug']);
    expect(problems({ slug: 'Tidak Rapi' })).toEqual(['slug']);
  });

  it('menolak gambar dari situs lain, di isi maupun gambar utama', () => {
    const src = 'https://situs-lain.com/a.webp';
    const image = { type: 'image', attrs: { src } };
    const cover = { src, width: 16, height: 9, alt: '', caption: '' };
    const content = { type: 'doc', content: [{ type: 'blockquote', content: [image] }] };
    expect(problems({ content, cover })).toEqual(['content', 'cover']);
    expect(problems({ cover: { ...cover, src: '/contoh/gambar-1.webp' } })).toEqual([]);
  });

  it('menolak alamat yang dipakai draft maupun artikel terbit lain', () => {
    const other = {
      id: 'x',
      author: '',
      draft: makeFields({ slug: 'draft-lain' }),
      editedAt: '',
      live: { fields: makeFields({ slug: 'terbit-lain' }), publishedAt: '' },
    };
    for (const slug of ['draft-lain', 'terbit-lain']) {
      const [problem] = findPublishProblems(makeFields({ slug }), [other], categories);
      expect(problem?.message).toContain('sudah dipakai');
    }
  });
});

describe('deskripsi pratinjau tautan', () => {
  it('memakai ringkasan bila ada', () => {
    expect(describeArticle({ summary: ' Ringkas ', content: paragraph('Isi') })).toBe('Ringkas');
  });
  it('memakai kalimat pembuka bila ringkasan kosong', () => {
    expect(describeArticle({ summary: '', content: paragraph('Isi pendek.') })).toBe('Isi pendek.');
    const long = describeArticle({ summary: ' ', content: paragraph('kata '.repeat(100)) });
    expect(long.length).toBeLessThanOrEqual(161);
    expect(long).toMatch(/kata…$/);
  });
  it('tetap aman untuk artikel yang hanya berisi gambar', () => {
    expect(describeArticle({ summary: '', content: { type: 'doc', content: [{ type: 'image' }] } })).toBe('');
  });
});
