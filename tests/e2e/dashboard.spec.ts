import { editor, expect, openFresh, publish, test, writeArticle } from './helpers';

test('daftar artikel bisa dicari dan disaring', async ({ page }) => {
  await page.goto('/admin/');
  const rows = page.getByRole('main').getByRole('listitem');
  await expect(rows).toHaveCount(9);
  await expect(rows.first()).toContainText('Cara membaca grafik tanpa tertipu');
  await expect(rows.first()).toContainText('Hari ini');

  await page.getByLabel('Status').selectOption('Draft');
  await expect(rows).toHaveCount(1);
  await page.getByLabel('Status').selectOption('Terbit');
  await expect(rows).toHaveCount(8);
  await page.getByLabel('Cari judul').fill('BATAGOR');
  await expect(rows).toHaveCount(1);
  await page.getByLabel('Cari judul').fill('zzz');
  await expect(page.getByText('Tidak ada artikel yang cocok.')).toBeVisible();
});

test('label Mode demo terlihat di semua halaman dashboard, tanpa login', async ({ page }) => {
  for (const path of ['/admin/', '/admin/editor/', '/admin/rubrik/', '/admin/pratinjau/?id=contoh-1']) {
    await page.goto(path);
    await expect(page.getByText(/^Mode demo/)).toBeVisible();
  }
});

test('hanya satu headline yang berlaku di halaman depan', async ({ page }) => {
  await writeArticle(page, 'Headline baru', 'Isi.');
  await page.getByLabel('Jadikan headline').check();
  await publish(page);
  await openFresh(page, '/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Headline baru');
  await page.goto('/admin/editor/?id=contoh-1');
  await expect(page.getByLabel('Jadikan headline')).not.toBeChecked();
  await expect(editor(page).status).toHaveText('Terbit 28 Des 2026');
});

test('rubrik bisa ditambah, diganti namanya, dan dihapus', async ({ page }) => {
  const rows = page.getByRole('main').getByRole('listitem');
  await page.goto('/admin/rubrik/');
  await expect(rows).toHaveCount(4);

  await page.getByLabel('Nama rubrik baru').fill('Lingkungan');
  await page.getByLabel('Nama rubrik baru').press('Enter');
  await expect(rows).toHaveCount(5);
  await expect(page.getByLabel('Nama rubrik baru')).toHaveValue('');
  await page.getByLabel('Nama rubrik baru').fill('lingkungan');
  await page.getByRole('button', { name: 'Tambah rubrik' }).click();
  await expect(page.getByRole('alert')).toHaveText('Rubrik “lingkungan” sudah ada.');

  await page.getByRole('button', { name: 'Ganti nama Lingkungan' }).click();
  await page.getByLabel('Nama baru untuk Lingkungan').fill('Alam');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(rows.last()).toContainText('Alam');
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.getByRole('button', { name: 'Hapus Sains' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hapus rubrik Sains?' });
  await dialog.getByLabel('Pindahkan 3 artikel ke').selectOption('Alam');
  await dialog.getByRole('button', { name: 'Hapus' }).click();
  await expect(rows).toHaveCount(4);
  await expect(rows.last()).toContainText('3 artikel');

  // Rubrik baru belum punya berkas HTML, tetapi halamannya tetap bisa dibuka.
  await openFresh(page, '/');
  const nav = page.getByRole('navigation', { name: 'Rubrik' });
  await expect(nav.getByRole('link')).toHaveText(['Terbaru', 'Opini', 'Teknologi', 'Ekonomi', 'Alam']);
  await nav.getByRole('link', { name: 'Alam' }).click();
  await expect(page).toHaveURL('/rubrik/lingkungan/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Alam');
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2);
  await openFresh(page, '/rubrik/sains/');
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
});

test('artikel contoh bisa dikembalikan setelah diutak-atik', async ({ page }) => {
  await writeArticle(page, 'Sementara', 'Isi.');
  await page.goto('/admin/');
  await expect(page.getByText('Sementara')).toBeVisible();
  await page.getByRole('button', { name: 'Kembalikan artikel contoh' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Kembalikan' }).click();
  await expect(page.getByText('Sementara')).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(9);
  await page.goto('/');
  await expect(page.getByText('Semua artikel di halaman ini adalah contoh')).toBeVisible();
});

test('label contoh bisa dilepas saat artikel contoh dijadikan tulisan sendiri', async ({ page }) => {
  await page.goto('/admin/editor/?id=contoh-4');
  await page.getByLabel('Beri label Contoh').uncheck();
  await page.getByRole('button', { name: 'Perbarui' }).click();
  await expect(editor(page).status).toHaveText('Terbit 24 Des 2026');
  await openFresh(page, '/artikel/uang-saku-inflasi-dan-batagor/');
  await expect(page.getByText('Sebagian artikel di halaman ini adalah contoh')).toBeVisible();
});
