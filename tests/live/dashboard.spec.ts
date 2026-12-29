import { expect, test, type Page } from '@playwright/test';
import { editor } from '../e2e/helpers';

const API = 'http://localhost:4398';

interface ServerState {
  drafts: { title: string }[];
  articles: { title: string; content: unknown }[];
  pictures: string[];
  builds: number;
}

/** Mengatur server tiruan dan membaca isinya. */
async function server(change: Record<string, unknown> = {}): Promise<ServerState> {
  const response = await fetch(`${API}/test`, { method: 'POST', body: JSON.stringify(change) });
  return (await response.json()) as ServerState;
}

async function signIn(page: Page, email = 'admin@verba.test', password = 'benar') {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
}

test.beforeEach(() => server({ reset: true }));

test('pembaca melihat artikel terbit tanpa menghubungi Supabase', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).port !== '4397') outside.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Artikel pertama' })).toBeVisible();
  await expect(page.getByText('adalah contoh')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Portofolio' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Artikel pertama' }).first().click();
  await expect(page.getByText('Isi yang sudah terbit.')).toBeVisible();
  await expect(page.getByText('Syaban Ibrahim')).toBeVisible();
  const picture = page.locator('main img').first();
  await expect(picture).toHaveAttribute('src', /^\/gambar\//);
  await expect
    .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await page.waitForLoadState('networkidle');
  expect(outside).toEqual([]);
});

test('halaman publik terbuka untuk mesin pencari dan punya pratinjau tautan', async ({ request }) => {
  const read = async (path: string) => (await request.get(path)).text();
  for (const path of ['/', '/rubrik/opini/', '/artikel/artikel-pertama/']) {
    expect(await read(path), path).not.toContain('noindex');
  }
  for (const path of ['/admin/', '/admin/akun/', '/cari/', '/tidak-ada/']) {
    expect(await read(path), path).toContain('noindex');
  }
  const article = await read('/artikel/artikel-pertama/');
  expect(article).toContain('<meta property="og:title" content="Artikel pertama">');
  expect(article).toMatch(/<meta property="og:description" content="[^"]+">/);
  const image = /property="og:image" content="https:\/\/verba\.my\.id(\/bagikan\/[^"]+\.jpg)"/.exec(article)?.[1];
  const picture = await request.get(image ?? '/gambar-tidak-ditemukan');
  expect(picture.headers()['content-type']).toBe('image/jpeg');
  expect((await picture.body()).length).toBeLessThan(300_000);
  expect((await request.get('/bagikan.png')).headers()['content-type']).toBe('image/png');

  const sitemap = await read('/sitemap.xml');
  expect(sitemap).toContain('<loc>https://verba.my.id/artikel/artikel-pertama/</loc>');
  expect(sitemap).not.toMatch(/admin|rubrik\/sains/);
  expect(await read('/robots.txt')).toContain('https://verba.my.id/sitemap.xml');
});

test('dashboard hanya terbuka untuk admin', async ({ page }) => {
  for (const path of ['/admin/', '/admin/editor/', '/admin/rubrik/', '/admin/akun/', '/admin/pratinjau/?id=x']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Masuk ke dashboard' }), path).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Dashboard' })).toHaveCount(0);
  }
  await page.goto('/admin/');
  await signIn(page, 'admin@verba.test', 'salah');
  await expect(page.getByRole('alert')).toHaveText('Email atau password salah.');
  await signIn(page, 'orang@lain.test');
  await expect(page.getByRole('alert')).toHaveText('Akun ini belum terdaftar di redaksi Verba.');
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Artikel', exact: true })).toBeVisible();
  await expect(page.getByText('Mode demo')).toHaveCount(0);

  // Tombol keluar harus terjangkau di HP tanpa menggeser menu.
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.getByRole('button', { name: 'Keluar' })).toBeInViewport({ ratio: 1 });

  // Tetap masuk setelah dimuat ulang, sampai keluar sendiri.
  await page.reload();
  await expect(page.getByText('Artikel pertama')).toBeVisible();
  const reopened = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Keluar' }).click();
  await reopened;
  await expect(page.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeVisible();
});

test('menulis, mengunggah gambar, lalu menerbitkan', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/admin/editor/');
  await signIn(page);
  const { title, body, category, status, saved } = editor(page);
  await title.fill('Tulisan baru');
  await body.click();
  await page.keyboard.type('Paragraf pertama.');
  await category.selectOption('Sains');
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Pilih gambar' }).click();
  await (await choosing).setFiles('public/contoh/gambar-3.webp');
  // Belum ada di situs, jadi gambarnya diambil dari penyimpanan.
  const cover = page.getByRole('group', { name: 'Gambar utama' }).locator('img');
  await expect(cover).toHaveAttribute('src', new RegExp(`^${API}/storage/`));
  await expect
    .poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await saved();
  expect((await server()).builds).toBe(0);

  await page.getByRole('button', { name: 'Terbitkan' }).click();
  await expect(status).toHaveText(/^Terbit \d/);
  await expect(page.getByText('Situs sedang diperbarui.')).toBeVisible();
  await expect.poll(async () => (await server()).builds).toBe(1);

  // Suntingan berikutnya tidak menyentuh versi yang dilihat pembaca.
  await title.fill('Judul rahasia');
  await expect(status).toHaveText(/Pembaca masih melihat versi lama/);
  const after = await server();
  expect(after.articles.map((article) => article.title)).toEqual(['Tulisan baru', 'Artikel pertama']);
  expect(after.drafts.map((draft) => draft.title)).toContain('Judul rahasia');
  expect(after.builds).toBe(1);
  expect(errors).toEqual([]);
});

test('kembali ke tab ini tidak membuka ulang editor yang isinya sama', async ({ page }) => {
  await page.goto('/admin/editor/?id=00000000-0000-4000-8000-0000000000a1');
  await signIn(page);
  const { body, saved } = editor(page);
  await body.click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Tambahan');
  await saved();
  const reload = page.waitForResponse((response) => response.url().includes('/rest/v1/drafts'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await reload;
  // Bila editornya dibuka ulang, kursor hilang dan huruf ini tidak masuk.
  await page.waitForTimeout(300);
  await page.keyboard.type(' lagi');
  await expect(body).toHaveText('Isi yang sudah terbit. Tambahan lagi');
});

test('sesi yang berakhir tidak menghilangkan tulisan', async ({ page }) => {
  await page.goto('/admin/editor/');
  await signIn(page);
  const { title, saved } = editor(page);
  await title.fill('Hampir hilang');
  await saved();
  await server({ expire: true });
  await title.fill('Hampir hilang, tapi tidak');
  await expect(page.getByRole('alert')).toHaveText(/Sesi Anda sudah berakhir/);
  await expect(title).toBeHidden();

  await signIn(page);
  await expect(title).toHaveValue('Hampir hilang, tapi tidak');
  await page.getByRole('button', { name: 'Coba simpan lagi' }).click();
  await saved();
  expect((await server()).drafts.map((draft) => draft.title)).toContain('Hampir hilang, tapi tidak');
});

test('situs yang gagal diperbarui diberitahukan dan bisa dicoba lagi', async ({ page }) => {
  await server({ hook: false });
  await page.goto('/admin/editor/?id=00000000-0000-4000-8000-0000000000a1');
  await signIn(page);
  await page.getByRole('button', { name: 'Batalkan terbit' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batalkan terbit' }).click();
  await expect(page.getByText(/situs belum diperbarui/)).toContainText('Deploy Hook');
  // Pesannya tidak hilang saat pindah halaman.
  await page.goto('/admin/');
  await expect(page.getByText(/situs belum diperbarui/)).toBeVisible();
  await server({ hook: true });
  await page.getByRole('button', { name: 'Coba lagi' }).click();
  await expect(page.getByText('Situs sedang diperbarui.')).toBeVisible();
  await expect.poll(async () => (await server()).builds).toBe(1);
});

test('penulis hanya mengurus tulisannya sendiri', async ({ page }) => {
  await page.goto('/admin/');
  await signIn(page, 'penulis@verba.test');
  await expect(page.getByText('Belum ada artikel.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rubrik' })).toHaveCount(0);

  await page.goto('/admin/rubrik/');
  await expect(page.getByText('Rubrik hanya bisa diatur oleh admin.')).toBeVisible();
  await page.goto('/admin/editor/?id=00000000-0000-4000-8000-0000000000a1');
  await expect(page.getByText('Artikel ini tidak ada.')).toBeVisible();

  await page.goto('/admin/editor/');
  const { title, body, category, status, saved } = editor(page);
  await expect(title).toBeVisible();
  await expect(page.getByLabel('Jadikan headline')).toHaveCount(0);
  await expect(page.getByLabel('Pilihan penulis')).toHaveCount(0);
  await title.fill('Tulisan kedua');
  await body.click();
  await page.keyboard.type('Isi tulisan kedua.');
  await category.selectOption('Sains');
  await saved();
  await page.getByRole('button', { name: 'Pratinjau' }).click();
  await expect(page.getByText('Penulis Uji')).toBeVisible();
  await page.getByRole('link', { name: 'Kembali ke editor' }).click();
  await page.getByRole('button', { name: 'Terbitkan' }).click();
  await expect(status).toHaveText(/^Terbit \d/);
  await expect.poll(async () => (await server()).builds).toBe(1);

  // Admin melihat semuanya, lengkap dengan nama penulisnya.
  await page.getByRole('button', { name: 'Keluar' }).click();
  await signIn(page);
  await expect(page.getByRole('listitem').filter({ hasText: 'Tulisan kedua' })).toContainText('Penulis Uji');
  await expect(page.getByRole('listitem').filter({ hasText: 'Artikel pertama' })).toContainText('Syaban Ibrahim');
});

test('mengganti password', async ({ page }) => {
  await page.goto('/admin/akun/');
  await signIn(page, 'penulis@verba.test');
  await expect(page.getByText('Anda masuk sebagai Penulis Uji, penulis.')).toBeVisible();
  const change = async (current: string, next: string, repeat = next) => {
    await page.getByLabel('Password sekarang').fill(current);
    await page.getByLabel('Password baru', { exact: false }).first().fill(next);
    await page.getByLabel('Ulangi password baru').fill(repeat);
    await page.getByRole('button', { name: 'Ganti password' }).click();
  };
  await change('salah', 'rahasia-baru');
  await expect(page.getByRole('alert')).toHaveText('Password yang sekarang salah.');
  await change('benar', 'rahasia-baru', 'rahasia-beda');
  await expect(page.getByRole('alert')).toHaveText('Ulangi password baru dengan isi yang sama.');
  await change('benar', 'rahasia-baru');
  await expect(page.getByText('Password sudah diganti.')).toBeVisible();

  await page.getByRole('button', { name: 'Keluar' }).click();
  await signIn(page, 'penulis@verba.test', 'benar');
  await expect(page.getByRole('alert')).toHaveText('Email atau password salah.');
  await signIn(page, 'penulis@verba.test', 'rahasia-baru');
  await expect(page.getByRole('heading', { name: 'Artikel', exact: true })).toBeVisible();
});
