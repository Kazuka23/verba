import { makeArticles } from '../unit/helpers';
import { expect, expectNoSideScroll, openFresh, seedPublished, test } from './helpers';

/** Judul yang tampil, tanpa tautan gambar yang disembunyikan dari pembaca layar. */
const TITLES = 'main a[href^="/artikel/"]:not([aria-hidden])';

for (const count of [0, 1, 3, 20]) {
  test(`halaman depan rapi dengan ${count} artikel`, async ({ page }) => {
    await seedPublished(
      page,
      makeArticles(count, (number) => ({ pick: number % 6 === 0 })),
    );
    await openFresh(page, '/');

    const links = await page
      .locator(TITLES)
      .evaluateAll((items) => items.map((item) => item.getAttribute('href')));
    expect(new Set(links).size, 'artikel tidak boleh berulang').toBe(links.length);
    if (count === 0) {
      await expect(page.getByRole('heading', { name: 'Belum ada artikel' })).toBeVisible();
    } else {
      expect(links.length).toBe(Math.min(count, 17));
      await expect(page.locator('main h1')).toHaveCount(1);
    }

    // Tidak ada bagian yang hanya berisi judul.
    for (const section of await page.locator('main :is(section, aside)').all()) {
      if (count > 0) expect(await section.locator('a').count()).toBeGreaterThan(0);
    }
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoSideScroll(page);
    }
  });
}

test('halaman depan bawaan menampilkan artikel contoh dan menyebutnya contoh', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Semua artikel di halaman ini adalah contoh')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Sekolah mengajari kita menjawab, jarang mengajari kita bertanya',
  );
});
