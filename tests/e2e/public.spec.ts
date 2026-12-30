import { CHANGE_KEY } from '../../src/data/demo/store';
import { expect, openFresh, publish, ready, test, writeArticle } from './helpers';

const FIRST = '/artikel/sekolah-mengajari-kita-menjawab/';

test('artikel bisa dibuka dari halaman depan dan rubrik', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Verba | Opini & Artikel');
  await page.getByRole('navigation', { name: 'Rubrik' }).getByRole('link', { name: 'Sains' }).click();
  await expect(page).toHaveTitle('Sains | Verba');
  await page.getByRole('link', { name: /Sungai kecil di belakang sekolah/ }).click();
  await expect(page).toHaveURL('/artikel/sungai-kecil-menyimpan-data/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Sungai kecil');
  await expect(page.getByRole('heading', { name: 'Baca juga' })).toBeVisible();
});

test('pencarian menemukan isi artikel dan bisa dibagikan lewat alamat', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Cari artikel' }).click();
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('termometer');
  await expect(page.getByText('1 artikel cocok dengan “termometer”.')).toBeVisible();
  await expect(page).toHaveURL('/cari/?q=termometer');

  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue('termometer');
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1);

  await page.getByRole('searchbox').fill('zzz');
  await expect(page.getByText('Tidak ada artikel yang cocok dengan “zzz”.')).toBeVisible();
});

test('ketikan sebelum skrip selesai dimuat tidak hilang', async ({ page }) => {
  let release = () => undefined as void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/cari/', { waitUntil: 'commit' });
  await page.getByRole('searchbox').fill('termometer');
  release();
  await expect(page.getByText('1 artikel cocok dengan “termometer”.')).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveValue('termometer');
});

test('alamat yang salah menampilkan halaman 404 berbahasa Indonesia', async ({ page }) => {
  for (const path of ['/tidak-ada/', '/artikel/tidak-ada/', '/rubrik/tidak-ada/']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
  }
  await page.goto('/tidak-ada/');
  await page.getByRole('link', { name: 'Ke halaman depan' }).click();
  await expect(page).toHaveURL('/');
});

test('tema mengikuti perangkat, bisa diganti, dan diingat', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const light = 'rgb(255, 255, 255)';
  const dark = 'rgb(22, 22, 24)';

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  expect(await background()).toBe(dark);
  await ready(page);
  await page.getByRole('button', { name: 'Ganti tema' }).click();
  expect(await background()).toBe(light);

  await page.goto(FIRST);
  expect(await background()).toBe(light);
  await page.goto('/admin/');
  expect(await background()).toBe(light);
});

test('tombol Bagikan menyalin alamat artikel', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Chromium di Linux tidak punya menu berbagi. Dipastikan lagi supaya test ini tetap sama di mana pun.
  await page.addInitScript(() => delete (Navigator.prototype as { share?: unknown }).share);
  await page.goto(`${FIRST}?dari=beranda`);
  await ready(page);
  await page.getByRole('button', { name: 'Bagikan' }).click();
  await expect(page.getByRole('button', { name: 'Tautan disalin' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(`http://localhost:4399${FIRST}`);
});

test('artikel asli dan artikel contoh dibedakan di halaman yang sama', async ({ page }) => {
  await writeArticle(page, 'Tulisan asli', 'Bukan contoh.');
  await publish(page);
  await openFresh(page, '/rubrik/sains/');
  await expect(page.getByText('Sebagian artikel di halaman ini adalah contoh')).toBeVisible();
  const rows = page.getByRole('main').getByRole('listitem');
  await expect(rows.filter({ hasText: 'Tulisan asli' }).getByText('Contoh', { exact: true })).toHaveCount(0);
  await expect(rows.filter({ hasText: 'Sungai kecil' }).getByText('Contoh', { exact: true })).toHaveCount(1);
});

test('halaman publik tetap terbaca saat penyimpanan browser rusak', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, 'test');
    IDBFactory.prototype.open = () => {
      throw new Error('Penyimpanan rusak');
    };
  }, CHANGE_KEY);
  await openFresh(page, FIRST);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Sekolah mengajari/);
  await page.goto('/cari/?q=sekolah');
  await expect(page.getByText('Pencarian gagal. Coba lagi sebentar lagi.')).toBeVisible();
});
