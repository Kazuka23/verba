import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { data } from '../../src/data';
import { hasUnpublishedChanges } from '../../src/lib/article';
import { makeFields, paragraph } from './helpers';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
});

beforeEach(async () => {
  await data.reset?.();
});

const publishedTitles = async () => (await data.listPublished()).map((article) => article.title);

describe('mode demo', () => {
  it('dimulai dengan 8 artikel terbit dan 1 draft, semuanya berlabel contoh', async () => {
    const records = await data.listRecords();
    expect(records.filter((record) => record.live)).toHaveLength(8);
    expect(records.filter((record) => !record.live)).toHaveLength(1);
    expect(records.every((record) => record.draft.sample)).toBe(true);
    expect((await data.listCategories()).map((category) => category.name)).toEqual([
      'Opini',
      'Teknologi',
      'Sains',
      'Ekonomi',
    ]);
    expect(data.changedSinceBuild()).toBe(false);
  });

  it('menyimpan draft tanpa menampilkannya ke pembaca', async () => {
    const record = await data.saveDraft(null, makeFields());
    expect(data.changedSinceBuild()).toBe(true);
    expect(await data.getRecord(record.id)).toEqual(record);
    expect(await publishedTitles()).not.toContain('Judul baru');
    expect(await data.getPublished('judul-baru')).toBeNull();
  });

  it('menerbitkan artikel baru di urutan teratas', async () => {
    const { id } = await data.saveDraft(null, makeFields());
    await data.publish(id);
    expect((await publishedTitles())[0]).toBe('Judul baru');
    expect((await data.getPublished('judul-baru'))?.category.name).toBe('Opini');
  });

  it('menahan suntingan artikel terbit sampai diterbitkan lagi, tanpa mengubah tanggalnya', async () => {
    const { id } = await data.saveDraft(null, makeFields());
    const first = await data.publish(id);
    const edited = await data.saveDraft(id, makeFields({ title: 'Judul revisi' }));

    expect(hasUnpublishedChanges(first)).toBe(false);
    expect(hasUnpublishedChanges(edited)).toBe(true);
    expect(await publishedTitles()).toContain('Judul baru');

    const second = await data.publish(id);
    expect(await publishedTitles()).toContain('Judul revisi');
    expect(second.live?.publishedAt).toBe(first.live?.publishedAt);
  });

  it('membatalkan terbit tanpa menghapus draft', async () => {
    await data.unpublish('contoh-1');
    expect(await data.getPublished('sekolah-mengajari-kita-menjawab')).toBeNull();
    expect((await data.getRecord('contoh-1'))?.draft.title).toContain('Sekolah');
  });

  it('menghapus artikel sampai kosong', async () => {
    for (const record of await data.listRecords()) await data.removeArticle(record.id);
    expect(await data.listRecords()).toEqual([]);
    expect(await data.listPublished()).toEqual([]);
  });

  it('menolak terbit bila belum lengkap atau alamat bentrok', async () => {
    const empty = await data.saveDraft(null, makeFields({ content: paragraph('') }));
    await expect(data.publish(empty.id)).rejects.toThrow('Isi artikel masih kosong.');
    const clash = await data.saveDraft(null, makeFields({ slug: 'langit-bandung-cepat-mendung' }));
    await expect(data.publish(clash.id)).rejects.toThrow('sudah dipakai');
  });

  it('hanya menyisakan satu headline', async () => {
    const { id } = await data.saveDraft(null, makeFields({ headline: true }));
    await data.publish(id);
    const headlines = (await data.listPublished()).filter((article) => article.headline);
    expect(headlines.map((article) => article.id)).toEqual([id]);
    expect((await data.getRecord('contoh-1'))?.draft.headline).toBe(false);
  });

  it('memberi pesan jelas bila artikel sudah dihapus di tab lain', async () => {
    await data.removeArticle('contoh-2');
    await expect(data.saveDraft('contoh-2', makeFields())).rejects.toThrow('sudah dihapus');
    await expect(data.publish('contoh-2')).rejects.toThrow('sudah dihapus');
  });

  it('menemukan artikel dari kata di dalam isinya', async () => {
    const found = await data.searchPublished('titik koma');
    expect(found.map((article) => article.id)).toEqual(['contoh-5']);
    expect(found[0]).not.toHaveProperty('content');
  });
});

describe('rubrik', () => {
  it('menambah rubrik di urutan terakhir dengan alamat unik', async () => {
    const first = await data.addCategory('  Sains   Data ');
    expect(first).toMatchObject({ name: 'Sains Data', slug: 'sains-data' });
    await expect(data.addCategory('sains data')).rejects.toThrow('sudah ada');
    await expect(data.addCategory('  ')).rejects.toThrow('belum diisi');
    expect((await data.listCategories()).at(-1)?.name).toBe('Sains Data');
  });

  it('mengganti nama tanpa mengubah alamat', async () => {
    await data.renameCategory('sains', 'Ilmu Alam');
    const article = await data.getPublished('langit-bandung-cepat-mendung');
    expect(article?.category).toEqual({ id: 'sains', name: 'Ilmu Alam', slug: 'sains' });
    await expect(data.renameCategory('sains', 'Opini')).rejects.toThrow('sudah ada');
  });

  it('memindahkan artikel sebelum menghapus rubrik', async () => {
    await expect(data.removeCategory('sains', null)).rejects.toThrow('rubrik tujuan');
    await data.removeCategory('sains', 'opini');
    const article = await data.getPublished('langit-bandung-cepat-mendung');
    expect(article?.category.name).toBe('Opini');
    expect(await data.listPublished()).toHaveLength(8);
    expect((await data.getRecord('contoh-draft'))?.draft.categoryId).toBe('opini');
  });

  it('tidak menghapus rubrik terakhir', async () => {
    for (const id of ['teknologi', 'sains', 'ekonomi']) await data.removeCategory(id, 'opini');
    await expect(data.removeCategory('opini', null)).rejects.toThrow('paling sedikit satu');
  });
});
