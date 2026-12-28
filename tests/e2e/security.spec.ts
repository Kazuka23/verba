import { readdirSync } from 'node:fs';
import { test as plainTest, type Page } from '@playwright/test';
import { makeArticle, paragraph } from '../unit/helpers';
import { editor, expect, openFresh, publish, seedPublished, test, writeArticle } from './helpers';

const OUTSIDE = 'https://situs-lain.invalid';
const COVER = 'public/contoh/gambar-2.webp';
/** Bila salah satu lolos, `document.documentElement.dataset.bobol` terisi. */
const HACK = 'document.documentElement.dataset.bobol=1';
const PAYLOAD = `"><script>${HACK}</script><img src=x onerror=${HACK}>`;

/** Nama rubrik paling panjang 40 huruf. */
const SHORT = '<svg onload=document.body.id="bobol">';

/** Mencatat semua permintaan ke luar situs. */
function watchOutside(page: Page) {
  const outside: string[] = [];
  page.context().on('request', (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith('http') && hostname !== 'localhost') outside.push(request.url());
  });
  return outside;
}

const expectSafe = async (page: Page) => {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).not.toHaveAttribute('data-bobol');
};

/** Menempel atau menjatuhkan HTML, seperti saat menyalin dari halaman lain. */
const give = (page: Page, type: 'paste' | 'drop', html: string) =>
  editor(page).body.evaluate(
    (element, { type, html }) => {
      const data = new DataTransfer();
      data.setData('text/html', html);
      data.setData('text/plain', 'cadangan');
      const box = element.lastElementChild?.getBoundingClientRect();
      const options = { bubbles: true, cancelable: true };
      element.dispatchEvent(
        type === 'paste'
          ? new ClipboardEvent('paste', { ...options, clipboardData: data })
          : new DragEvent('drop', {
              ...options,
              dataTransfer: data,
              clientX: (box?.x ?? 0) + 5,
              clientY: (box?.y ?? 0) + 5,
            }),
      );
    },
    { type, html },
  );

test('semua halaman terbuka dengan header keamanan dan tanpa galat CSP', async ({ page }) => {
  const outside = watchOutside(page);
  const files = readdirSync('dist', { recursive: true, encoding: 'utf8' });
  const paths = files
    .filter((file) => file.endsWith('.html'))
    .map((file) => `/${file.replaceAll('\\', '/').replace(/(index)?\.html$/, '')}`);
  expect(paths).toEqual(expect.arrayContaining(['/', '/404', '/admin/', '/admin/editor/']));

  for (const path of [...paths, '/artikel/tidak-ada/', '/admin/editor/?id=contoh-1', '/admin/pratinjau/?id=contoh-1']) {
    const headers = (await page.goto(path))?.headers() ?? {};
    await page.waitForLoadState('networkidle');
    const csp = headers['content-security-policy'] ?? '';
    expect(csp, path).toMatch(/default-src 'none'; script-src 'self' 'sha256-/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/unsafe-|\{\{/);
    expect(headers).toMatchObject({
      'x-frame-options': 'DENY',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
    });
  }
  expect(outside).toEqual([]);
});

// Memakai test biasa, karena di sini galat CSP justru yang diharapkan.
plainTest('CSP memblokir skrip dan gambar luar yang berhasil masuk ke halaman', async ({ page }) => {
  await page.goto('/');
  const blocked = await page.evaluate(
    async ({ hack, image }) => {
      const found: string[] = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        found.push(event.effectiveDirective);
      });
      const script = document.createElement('script');
      script.textContent = hack;
      const div = document.createElement('div');
      document.body.append(script, div);
      div.innerHTML = `<a onclick="${hack}">x</a><img src="${image}"><p style="color:red">x</p>`;
      div.querySelector('a')?.click();
      await new Promise((resolve) => setTimeout(resolve, 300));
      return found.sort();
    },
    { hack: HACK, image: `${OUTSIDE}/a.png` },
  );
  expect(blocked).toEqual(['img-src', 'script-src-attr', 'script-src-elem', 'style-src-attr']);
  await expect(page.locator('html')).not.toHaveAttribute('data-bobol');
});

test('skrip yang diketik di setiap isian editor tampil sebagai teks', async ({ page }) => {
  await page.goto('/admin/rubrik/');
  await page.getByLabel('Nama rubrik baru').fill(SHORT);
  await page.getByRole('button', { name: 'Tambah' }).click();
  await expect(page.getByText(SHORT).first()).toBeVisible();
  await expect(page.locator('#bobol')).toHaveCount(0);

  const { body, tool, slug, saved } = editor(page);
  await writeArticle(page, PAYLOAD, PAYLOAD, SHORT);
  await page.getByLabel('Ringkasan').fill(PAYLOAD);
  await slug.fill(PAYLOAD);
  await slug.blur();
  await expect(slug).toHaveValue(/^[a-z0-9-]+$/);

  const chooser = page.waitForEvent('filechooser');
  await tool('Gambar').click();
  await (await chooser).setFiles(COVER);
  const panel = page.getByRole('group', { name: 'Gambar terpilih' });
  await panel.getByLabel('Teks alternatif gambar').fill(PAYLOAD);
  await panel.getByLabel('Keterangan gambar').fill(PAYLOAD);
  await expect(body.locator('figcaption')).toHaveText(PAYLOAD);

  const coverChooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Pilih gambar' }).click();
  await (await coverChooser).setFiles(COVER);
  await expect(page.getByRole('button', { name: 'Hapus gambar utama' })).toBeVisible();
  await page.getByLabel('Teks alternatif gambar').last().fill(PAYLOAD);
  await page.getByLabel('Keterangan gambar').last().fill(PAYLOAD);
  await saved();
  await expectSafe(page);

  await page.getByRole('button', { name: 'Pratinjau' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PAYLOAD);
  await expectSafe(page);
  await page.getByRole('link', { name: 'Kembali ke editor' }).click();
  await publish(page);
  await page.getByRole('link', { name: 'Lihat artikel' }).click();
  const article = page.getByRole('article');
  await expect(article.getByRole('heading', { level: 1 })).toHaveText(PAYLOAD);
  await expect(article.locator('figcaption')).toHaveText([PAYLOAD, PAYLOAD]);
  await expect(article.getByRole('img').first()).toHaveAttribute('alt', PAYLOAD);
  await expectSafe(page);

  for (const path of ['/', '/admin/', `/cari/?q=${encodeURIComponent(PAYLOAD)}`]) {
    await openFresh(page, path);
    await expect(page.getByText(PAYLOAD).first()).toBeVisible();
    await expectSafe(page);
  }
});

test('data berbahaya di penyimpanan tidak menjalankan skrip dan tidak memanggil situs lain', async ({
  page,
}) => {
  const outside = watchOutside(page);
  const cover = { src: `${OUTSIDE}/sampul.png`, width: 16, height: 9, alt: PAYLOAD, caption: PAYLOAD };
  const links = ['javascript:' + HACK, '/\\situs-lain.invalid', '/\t/situs-lain.invalid'];
  const content = {
    type: 'doc',
    content: [
      ...links.map((href) => ({
        type: 'paragraph',
        content: [{ type: 'text', text: 'tautan', marks: [{ type: 'link', attrs: { href } }] }],
      })),
      { type: 'image', attrs: { src: `${OUTSIDE}/isi.png`, alt: PAYLOAD, caption: PAYLOAD } },
      ...(paragraph(PAYLOAD).content ?? []),
    ],
  };
  await seedPublished(page, [
    makeArticle(1, { title: PAYLOAD, summary: PAYLOAD, cover, content }),
    makeArticle(2, { cover: { ...cover, src: '/\\situs-lain.invalid/a.png' } }),
  ]);
  for (const path of [
    '/',
    '/artikel/artikel-1/',
    '/artikel/artikel-2/',
    '/rubrik/opini/',
    '/cari/?q=script',
    '/admin/',
    '/admin/pratinjau/?id=a1',
    '/admin/editor/?id=a1',
  ]) {
    await page.goto(path);
    await expect(page.getByText(/script|Artikel 2/).first()).toBeAttached();
    await expectSafe(page);
  }

  // Tautan dan gambar tidak ada di halaman, tetapi tulisannya tetap terbaca.
  await page.goto('/artikel/artikel-1/');
  const article = page.getByRole('article');
  await expect(article.getByText('tautan')).toHaveCount(3);
  await expect(article.getByRole('link', { name: 'tautan' })).toHaveCount(0);
  await expect(article.locator('img')).toHaveCount(0);
  expect(outside).toEqual([]);

  // Artikel ini tidak bisa diterbitkan lagi sebelum gambarnya diganti.
  const { title } = editor(page);
  await page.goto('/admin/editor/?id=a1');
  await title.fill('Judul baru');
  await page.getByRole('button', { name: 'Perbarui' }).click();
  await expect(page.getByRole('alert')).toContainText('Gambar utama berasal dari situs lain');
  await expect(page.getByRole('alert')).toContainText('Ada gambar di isi artikel');
});

test('gambar luar dibuang dari tempelan, teksnya tetap, dan alasannya disebutkan', async ({
  page,
}) => {
  const outside = watchOutside(page);
  const { body, tool, saved } = editor(page);
  const images = body.locator('figure img');
  const warning = page.getByRole('alert').filter({ hasText: 'Gambar dari luar situs ini' });
  await writeArticle(page, 'Uji tempel', 'Awal.');

  await give(page, 'paste', '<p style="color:red" onclick="x()">Tanpa gambar.</p>');
  await expect(body).toContainText('Tanpa gambar.');
  await expect(warning).toHaveCount(0);

  const sources = [
    `${OUTSIDE}/a.png`,
    '//situs-lain.invalid/a.png',
    '/\\situs-lain.invalid/a.png',
    '/&#9;/situs-lain.invalid/a.png',
    'file:///C:/foto.png',
    'data:image/png;base64,iVBORw0KGgo=',
    'data:image/svg+xml;base64,PHN2Zz4=',
  ];
  for (const [index, src] of sources.entries()) {
    const type = index === 1 ? 'drop' : 'paste';
    await give(
      page,
      type,
      `<p>Sebelum ${index}</p><figure><img src="${src}"><figcaption>Foto ${index}</figcaption></figure><p>Sesudah ${index}</p>`,
    );
    await expect(body).toContainText(`Sesudah ${index}`);
    await expect(body).toContainText(`Foto ${index}`);
    await expect(images).toHaveCount(0);
  }
  await expect(warning).toBeVisible();

  // Tempelan yang isinya hanya gambar luar tidak menghapus teks yang sedang dipilih.
  await body.press('Control+a');
  await give(page, 'paste', `<img src="${OUTSIDE}/a.png">`);
  await expect(body).toContainText('Awal.');

  // Gambar dari situs ini sendiri boleh, dan alamat lengkapnya dipendekkan.
  await body.press('Control+End');
  await give(page, 'paste', `<p>Sendiri</p><img src="${new URL('/contoh/gambar-1.webp', page.url()).href}">`);
  await expect(images).toHaveAttribute('src', '/contoh/gambar-1.webp');

  // Gambar unggahan tetap bisa dipindah dengan potong dan tempel.
  const chooser = page.waitForEvent('filechooser');
  await tool('Gambar').click();
  await (await chooser).setFiles(COVER);
  await expect(images).toHaveCount(2);
  await expect(warning).toHaveCount(0);
  await body.locator('figure').last().click();
  await page.keyboard.press('Control+x');
  await expect(images).toHaveCount(1);
  await page.keyboard.press('Control+v');
  await expect(images).toHaveCount(2);
  await expect(images.last()).toHaveAttribute('src', /^data:image\/webp;base64,/);
  await expect(warning).toHaveCount(0);
  await saved();
  expect(outside).toEqual([]);
});

test('format dari Google Docs dan Word ikut tertempel tanpa galat CSP', async ({ page }) => {
  const { body } = editor(page);
  await writeArticle(page, 'Uji format', 'Awal.');
  await give(
    page,
    'paste',
    `<meta charset="utf-8"><b style="font-weight:normal" id="docs-internal-guid-1"><p style="line-height:1.4"><span style="font-weight:400">biasa </span><span style="font-weight:700">tebal</span><span style="font-style:italic"> miring</span></p></b>`,
  );
  await expect(body.locator('strong')).toHaveText('tebal');
  await expect(body.locator('em')).toHaveText('miring');
  await expect(body).toContainText('biasa tebal miring');

  await body.press('Control+End');
  await body.press('Enter');
  await give(
    page,
    'paste',
    `<html><head><style>p.MsoNormal{margin:0;color:red}</style></head><body><!--StartFragment--><p class="MsoNormal" style="mso-margin-top-alt:auto">Dari <i style="mso-bidi-font-style:normal">Word</i><o:p></o:p></p><!--EndFragment--></body></html>`,
  );
  await expect(body.locator('em').last()).toHaveText('Word');
  await expect(body).not.toContainText('MsoNormal');
  await expect(body.locator('[style], [data-gaya-tempelan]')).toHaveCount(0);
});

test('ketikan bergaya Markdown tidak berubah menjadi gambar luar', async ({ page }) => {
  const { body } = editor(page);
  await writeArticle(page, 'Uji Markdown', `![foto](${OUTSIDE}/a.png) `);
  await expect(body).toContainText('![foto]');
  await expect(body.locator('img')).toHaveCount(0);
});
