import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

function filesIn(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

test('setiap halaman berbahasa Indonesia, dan artikel contoh tidak pernah masuk mesin pencari', () => {
  const pages = filesIn('dist').filter((file) => file.endsWith('.html'));
  expect(pages.length).toBeGreaterThan(15);
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    expect(html, page).toContain('<meta name="robots" content="noindex">');
    expect(html, page).toContain('<html lang="id">');
  }
});

test('halaman publik menunjuk alamat resmi situs', () => {
  const canonical = (page: string) =>
    /<link rel="canonical" href="([^"]+)">/.exec(readFileSync(join('dist', page), 'utf8'))?.[1];
  expect(canonical('index.html')).toBe('https://verba.my.id/');
  expect(canonical('rubrik/opini/index.html')).toBe('https://verba.my.id/rubrik/opini/');
  expect(canonical('404.html')).toBeUndefined();
  expect(canonical('admin/index.html')).toBeUndefined();
});

test('folder referensi tidak ikut terbit', () => {
  const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
  // Gambar contoh, huruf, dan logo memang dipakai situs. Sisanya tidak boleh ada di dist.
  const privateFiles = [...filesIn('reference/contoh-html'), ...filesIn('reference/screenshoot')];
  expect(privateFiles.length).toBeGreaterThan(0);
  const secrets = new Set(privateFiles.map(hash));
  for (const file of filesIn('dist')) {
    expect(secrets.has(hash(file)), file).toBe(false);
    expect(file).not.toMatch(/reference|referensi|contoh-html|screenshoot/);
  }
});

test('RSS memuat semua artikel terbit dengan tanda contoh', async ({ request }) => {
  const rss = await (await request.get('/rss.xml')).text();
  expect(rss.match(/<item>/g)).toHaveLength(8);
  expect(rss).toContain('<link>https://verba.my.id/artikel/');
  expect(rss.match(/<title>\[Contoh\]/g)).toHaveLength(8);
});
