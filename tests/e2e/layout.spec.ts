import { expect, expectNoSideScroll, test } from './helpers';

const paths = [
  '/',
  '/artikel/sekolah-mengajari-kita-menjawab/',
  '/artikel/belajar-cpp-dari-pesan-galat/',
  '/rubrik/teknologi/',
  '/cari/?q=sekolah',
  '/tidak-ada/',
  '/admin/',
  '/admin/editor/?id=contoh-5',
  '/admin/rubrik/',
  '/admin/pratinjau/?id=contoh-draft',
];

for (const width of [360, 768, 1440]) {
  test(`tidak ada halaman yang melebar di layar ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await expect(page.getByText(/^Memuat/)).toHaveCount(0);
      await expectNoSideScroll(page);
    }
  });
}

test('menu dashboard utuh di layar 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/admin/');
  const last = await page.getByRole('link', { name: 'Lihat situs' }).boundingBox();
  expect((last?.x ?? 0) + (last?.width ?? 999)).toBeLessThanOrEqual(360);
});
