import { describe, expect, test } from 'vitest';
import { findPictures } from '../../published-pictures';
import { DataError } from '../../src/data';
import { explain, SIGNED_OUT } from '../../src/data/supabase/errors';
import { sameJson } from '../../src/lib/article';

describe('pesan galat dari Supabase', () => {
  const violates = (name: string) => `new row violates check constraint "${name}"`;

  test.each([
    [{ code: '23505', message: 'duplicate key "articles_slug_key"' }, /sudah dipakai/],
    [{ code: '23514', message: violates('articles_slug') }, /huruf kecil/],
    [{ code: '23514', message: violates('drafts_title') }, /200 huruf/],
    [{ code: '23514', message: violates('articles_content') }, /tidak diizinkan/],
    [{ code: 'P0001', message: 'last_category' }, /paling sedikit satu rubrik/],
    [{ code: '', message: 'TypeError: Failed to fetch' }, /koneksi internet/],
  ])('%o', (error, message) => {
    const result = explain(error);
    expect(result).toBeInstanceOf(DataError);
    expect(result.message).toMatch(message);
  });

  test('sesi yang berakhir dikenali dari kode maupun status', () => {
    expect(explain({ code: '42501', message: 'permission denied' }).message).toBe(SIGNED_OUT);
    expect(explain({ code: 'PGRST303', message: 'JWT expired' }).message).toBe(SIGNED_OUT);
    expect(explain({ message: 'x', status: 401 }).message).toBe(SIGNED_OUT);
  });

  test('peran yang tidak cukup tidak dianggap sesi berakhir', () => {
    const result = explain({ code: '42501', message: 'permission denied', status: 403 });
    expect(result.message).toMatch(/tidak punya izin/);
  });

  test('galat yang tidak dikenal tidak ditampilkan mentah', () => {
    expect(explain({ code: 'XX000', message: 'rahasia server' })).not.toBeInstanceOf(DataError);
  });
});

test('gambar yang dipakai halaman ditemukan sekali saja', () => {
  const name = '11111111-2222-4333-8444-555555555555.webp';
  const page = `<img src="/gambar/${name}"> {&quot;src&quot;:&quot;/gambar/${name}&quot;} /gambar/../x.webp`;
  expect(findPictures([page, page])).toEqual([name]);
});

test('urutan kunci dari database tidak dianggap perubahan', () => {
  const a = { type: 'text', marks: [{ type: 'link', attrs: { href: '/a', rel: null } }] };
  const b = { marks: [{ attrs: { rel: null, href: '/a' }, type: 'link' }], type: 'text' };
  expect(sameJson(a, b)).toBe(true);
  expect(sameJson(a, { ...b, type: 'image' })).toBe(false);
  expect(sameJson([1, 2], [2, 1])).toBe(false);
  expect(sameJson({ a: 1 }, { a: 1, b: null })).toBe(false);
});
