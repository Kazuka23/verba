import { expect, test as base, type Page } from '@playwright/test';
import type { Article, ArticleRecord } from '../../src/data';
import { CHANGE_KEY, DB_NAME } from '../../src/data/demo/store';
import { categories } from '../unit/helpers';

export { expect };

/** Setiap test gagal bila ada halaman yang menulis galat ke konsol. */
export const test = base.extend<{ noErrors: undefined }>({
  noErrors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      context.on('weberror', (error) => errors.push(error.error().message));
      context.on('console', (message) => {
        // Artikel baru memang dijawab dengan status 404, lalu digambar oleh 404.html.
        const isExpected = message.text().includes('status of 404');
        if (message.type() === 'error' && !isExpected) errors.push(message.text());
      });
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

/** Mengisi penyimpanan browser dengan artikel terbit buatan, menggantikan artikel contoh. */
export async function seedPublished(page: Page, articles: Article[]) {
  const records = articles.map((article): ArticleRecord => {
    const { id, publishedAt, category, ...rest } = article;
    const fields = { ...rest, categoryId: category.id };
    return { id, author: 'Penulis Contoh', draft: fields, editedAt: publishedAt, live: { fields, publishedAt } };
  });
  await page.goto('/favicon.svg');
  await page.evaluate(
    async ({ name, key, records, categories }) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('articles', { keyPath: 'id' });
          request.result.createObjectStore('categories', { keyPath: 'id' });
        };
        request.onerror = () => reject(new Error('Database tidak bisa dibuka'));
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction(['articles', 'categories'], 'readwrite');
          for (const record of records) transaction.objectStore('articles').put(record);
          categories.forEach((category, position) =>
            transaction.objectStore('categories').put({ ...category, position }),
          );
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      });
      localStorage.setItem(key, 'test');
    },
    { name: DB_NAME, key: CHANGE_KEY, records, categories },
  );
}

/** Isi halaman tidak boleh lebih lebar dari layar. */
export async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${page.url()} melebar`).toBeLessThanOrEqual(0);
}

/** Menunggu isi hasil build selesai diganti dengan data browser. */
export async function openFresh(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('html')).not.toHaveAttribute('data-pending');
}

/** Menunggu tombol di halaman bisa dipakai. Sebelum itu, klik belum ada yang menangani. */
export async function ready(page: Page) {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

export const editor = (page: Page) => ({
  title: page.getByRole('textbox', { name: 'Judul artikel' }),
  body: page.getByRole('textbox', { name: 'Isi artikel' }),
  status: page.getByRole('status'),
  slug: page.getByLabel('Alamat artikel'),
  category: page.getByRole('combobox', { name: 'Rubrik' }),
  tool: (name: string) =>
    page.getByRole('toolbar', { name: 'Format teks' }).getByRole('button', { name, exact: true }),
  saved: () => expect(page.getByRole('status')).toHaveText(/^Draft tersimpan \d\d\.\d\d/),
});

/** Menulis artikel baru yang siap terbit, lalu menunggu sampai tersimpan. */
export async function writeArticle(page: Page, title: string, text: string, category = 'Sains') {
  const { title: titleBox, category: categoryBox, saved } = editor(page);
  await page.goto('/admin/editor/');
  await titleBox.fill(title);
  await titleBox.press('Enter');
  await page.keyboard.type(text);
  await categoryBox.selectOption(category);
  await saved();
}

export async function publish(page: Page) {
  await page.getByRole('button', { name: 'Terbitkan' }).click();
  await expect(page.getByRole('status')).toHaveText(/^Terbit \d/);
}
