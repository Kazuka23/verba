import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readingMinutes, trimContent } from '../../src/lib/content';
import { ALIGNMENTS, COLORS, FONTS, HIGHLIGHTS, SIZES, SPACINGS } from '../../src/lib/formats';
import { paragraph } from './helpers';

const folder = 'supabase/migrations';
const rules = readdirSync(folder)
  .sort()
  .map((file) => readFileSync(`${folder}/${file}`, 'utf8'))
  .filter((sql) => sql.includes('function private.is_known_format'))
  .at(-1);

test.each([
  ['color', COLORS],
  ['highlight', HIGHLIGHTS],
  ['size', SIZES],
  ['align', ALIGNMENTS],
  ['spacing', SPACINGS],
  ['font', FONTS],
])('pilihan %s sama dengan yang diterima database', (name, options) => {
  const values = options.flatMap(({ value }) => (value ? [`'${value}'`] : []));
  expect(rules).toContain(`'${name}', array[${values.join(', ')}]`);
});

test('format yang tidak dipakai tidak ikut disimpan', () => {
  const plain = { type: 'paragraph', content: [{ type: 'text', text: 'a' }] };
  const doc = {
    type: 'doc',
    attrs: { font: null },
    content: [{ ...plain, attrs: { align: null, spacing: 'loose' } }, { ...plain, attrs: { align: null } }],
  };
  expect(trimContent(doc)).toEqual({
    type: 'doc',
    content: [{ ...plain, attrs: { spacing: 'loose' } }, plain],
  });
});

test('lama membaca dihitung dari jumlah kata, paling sedikit satu menit', () => {
  const words = (count: number) => paragraph(Array(count).fill('kata').join(' '));
  expect(readingMinutes({ type: 'doc', content: [] })).toBe(1);
  expect(readingMinutes(words(150))).toBe(1);
  expect(readingMinutes(words(900))).toBe(5);
});
