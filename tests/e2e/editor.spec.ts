import { editor, expect, openFresh, publish, test, writeArticle } from './helpers';

const COVER = 'public/contoh/gambar-2.webp';

test('draft tersimpan otomatis dan bisa dilanjutkan setelah dimuat ulang', async ({ page }) => {
  const { title, body, status, slug, saved } = editor(page);
  await page.goto('/admin/');
  await page.getByRole('link', { name: 'Tulis artikel' }).click();
  await expect(status).toHaveText('Draft baru');
  await expect(page.getByRole('button', { name: 'Pratinjau' })).toBeDisabled();

  await title.fill('Belajar C++ dari nol');
  await title.press('Enter');
  await page.keyboard.type('Paragraf pertama.');
  await saved();
  await expect(page).toHaveURL(/\/admin\/editor\/\?id=\w+$/);
  await expect(slug).toHaveValue('belajar-cpp-dari-nol');

  await page.reload();
  await expect(title).toHaveValue('Belajar C++ dari nol');
  await expect(body).toHaveText('Paragraf pertama.');
  await page.goto('/admin/');
  await expect(page.getByRole('main').getByRole('listitem').first()).toContainText('Belajar C++ dari nol');

  // Masih draft, jadi pembaca belum melihatnya.
  await page.goto('/artikel/belajar-cpp-dari-nol/');
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
});

test('membuka artikel tanpa mengubah apa pun tidak menyimpan apa pun', async ({ page }) => {
  const { body, status } = editor(page);
  await page.goto('/admin/editor/?id=contoh-5');
  await body.click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(1200);
  await expect(status).toHaveText('Terbit 22 Des 2026');
  expect(await page.evaluate(() => localStorage.getItem('verba:demo'))).toBeNull();
});

test('draft bisa dipratinjau, diterbitkan, lalu tampil di seluruh situs', async ({ page }) => {
  await writeArticle(page, 'Rahasia tanah liat', 'Tanah liat menyimpan air.');
  await page.getByRole('button', { name: 'Pratinjau' }).click();
  await expect(page).toHaveURL(/\/admin\/pratinjau\//);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rahasia tanah liat');
  await expect(page.getByText('Mode demo')).toBeVisible();
  await page.getByRole('link', { name: 'Kembali ke editor' }).click();

  await publish(page);
  await page.getByRole('link', { name: 'Lihat artikel' }).click();
  await expect(page).toHaveURL('/artikel/rahasia-tanah-liat/');
  await expect(page).toHaveTitle('Rahasia tanah liat | Verba Syaban');
  await expect(page.getByRole('article')).toContainText('Tanah liat menyimpan air.');

  for (const path of ['/', '/rubrik/sains/', '/cari/?q=liat']) {
    await openFresh(page, path);
    await expect(page.getByRole('link', { name: /Rahasia tanah liat/ }).first()).toBeVisible();
  }
});

test('artikel yang belum lengkap tidak bisa terbit, dan alasannya disebutkan', async ({ page }) => {
  const { title, body, category, status } = editor(page);
  await page.goto('/admin/editor/');
  await page.getByRole('button', { name: 'Terbitkan' }).click();
  const alert = page.getByRole('alert');
  await expect(alert.getByRole('listitem')).toHaveText([
    'Judul belum diisi.',
    'Isi artikel masih kosong.',
    'Rubrik belum dipilih.',
    'Alamat artikel belum diisi.',
  ]);
  await expect(title).toHaveAttribute('aria-invalid', 'true');

  // Setiap masalah hilang begitu dibereskan.
  await title.fill('Lengkap');
  await expect(alert.getByRole('listitem')).toHaveCount(2);
  await body.fill('Isi.');
  await category.selectOption('Opini');
  await expect(alert).toHaveCount(0);
  await publish(page);
  await expect(status).toHaveText(/^Terbit/);
});

test('suntingan artikel terbit tidak bocor sebelum diperbarui', async ({ page }) => {
  const { title, status, slug } = editor(page);
  const path = '/artikel/langit-bandung-cepat-mendung/';
  await page.goto('/admin/editor/?id=contoh-3');
  await title.fill('Judul yang diperbarui');
  await expect(status).toHaveText(/Pembaca masih melihat versi lama\.$/);
  // Alamat artikel terbit tidak ikut berubah bersama judulnya.
  await expect(slug).toHaveValue('langit-bandung-cepat-mendung');

  await openFresh(page, path);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Mengapa langit Bandung');
  await page.goto('/admin/');
  await expect(page.getByText('Ada perubahan yang belum terbit')).toHaveCount(1);

  await page.getByRole('link', { name: 'Edit Judul yang diperbarui' }).click();
  await page.getByRole('button', { name: 'Perbarui' }).click();
  await expect(status).toHaveText('Terbit 26 Des 2026');
  await openFresh(page, path);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Judul yang diperbarui');
});

test('artikel terbit bisa ditarik kembali menjadi draft', async ({ page }) => {
  const { status, body } = editor(page);
  await page.goto('/admin/editor/?id=contoh-2');
  await page.getByRole('button', { name: 'Batalkan terbit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Batalkan terbit?' });
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
  await expect(status).toHaveText('Terbit 27 Des 2026');

  await page.getByRole('button', { name: 'Batalkan terbit' }).click();
  await dialog.getByRole('button', { name: 'Batalkan terbit' }).click();
  await expect(status).toHaveText(/^Draft tersimpan/);
  await expect(body).toContainText('Minta asisten AI');
  await expect(page.getByRole('button', { name: 'Terbitkan' })).toBeEnabled();

  await openFresh(page, '/artikel/kode-buatan-ai-perlu-pembaca-manusia/');
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
  await openFresh(page, '/');
  await expect(page.getByRole('link', { name: /Kode buatan AI/ })).toHaveCount(0);
});

test('artikel bisa dihapus setelah dikonfirmasi', async ({ page }) => {
  await page.goto('/admin/editor/?id=contoh-8');
  await page.getByRole('button', { name: 'Hapus artikel' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hapus artikel' })).toBeFocused();

  await page.getByRole('button', { name: 'Hapus artikel' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(page).toHaveURL('/admin/');
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(8);
  await expect(page.getByText('warung kopi')).toHaveCount(0);
  await page.goto('/admin/editor/?id=contoh-8');
  await expect(page.getByText('Artikel ini tidak ada.')).toBeVisible();
});

test('semua format di toolbar tampil sama di halaman publik', async ({ page }) => {
  const { body, tool, title } = editor(page);
  const type = (text: string) => page.keyboard.type(text);
  const enter = () => page.keyboard.press('Enter');

  await writeArticle(page, 'Uji format', 'Kata ');
  await tool('Tebal').click();
  await type('tebal');
  await expect(tool('Tebal')).toHaveAttribute('aria-pressed', 'true');
  await tool('Tebal').click();
  await type(' dan ');
  await tool('Miring').click();
  await type('miring');
  await tool('Miring').click();
  await enter();
  await tool('Subjudul').click();
  await type('Bagian satu');
  await enter();
  await tool('Daftar').click();
  await type('satu');
  await enter();
  await type('dua');
  await enter();
  await enter();
  await tool('Kutipan').click();
  await type('Kutipan penting.');
  await enter();
  await tool('Paragraf').click();
  await type('int a = 1;');
  await enter();
  await enter();
  await type('int b = 2;');
  // Tiga baris dipilih lalu dijadikan kode: hasilnya satu blok, bukan tiga.
  await page.keyboard.press('Shift+ArrowUp');
  await page.keyboard.press('Shift+ArrowUp');
  await page.keyboard.press('Shift+Home');
  await tool('Kode').click();
  await expect(tool('Kode')).toHaveAttribute('aria-pressed', 'true');
  await expect(body.locator('pre')).toHaveText('int a = 1;\n\nint b = 2;');

  await publish(page);
  await page.getByRole('link', { name: 'Lihat artikel' }).click();
  const article = page.locator('article > div');
  await expect(article.locator('p strong')).toHaveText('tebal');
  await expect(article.locator('p em')).toHaveText('miring');
  await expect(article.getByRole('heading', { level: 2 })).toHaveText('Bagian satu');
  await expect(article.getByRole('listitem')).toHaveText(['satu', 'dua']);
  await expect(article.getByRole('blockquote')).toHaveText('Kutipan penting.');
  await expect(article.locator('pre')).toHaveText('int a = 1;\n\nint b = 2;');
  await expect(title).toHaveCount(0);
});

test('toolbar bisa dipakai dengan keyboard saja', async ({ page }) => {
  const { body, tool } = editor(page);
  await writeArticle(page, 'Uji keyboard', 'teks');
  await page.keyboard.press('Control+A');
  await tool('Kutipan').focus();
  await page.keyboard.press('ArrowRight');
  await expect(tool('Tebal')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(body.locator('strong')).toHaveText('teks');
  await tool('Tebal').focus();
  await page.keyboard.press('End');
  await expect(tool('Huruf artikel')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tool('Paragraf')).toBeFocused();

  // Daftar pilihan juga bisa dibuka, dipilih, dan ditutup tanpa mouse.
  await tool('Warna teks').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitemradio', { name: 'Bawaan' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(body.locator('[data-color="red"]')).toHaveText('teks');
  await expect(body).toBeFocused();
  await tool('Stabilo').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(tool('Stabilo')).toBeFocused();
});

test('warna, stabilo, ukuran, letak, dan huruf tampil sama di halaman publik', async ({ page }) => {
  const { body, tool, saved } = editor(page);
  const pick = async (menu: string, option: string) => {
    await tool(menu).click();
    await page.getByRole('menuitemradio', { name: option }).click();
  };
  await writeArticle(page, 'Uji gaya', 'Teks penting');
  await page.keyboard.press('Control+Shift+ArrowLeft');
  await pick('Warna teks', 'Biru');
  await pick('Stabilo', 'Kuning');
  await pick('Ukuran teks', 'Besar');
  await tool('Garis bawah').click();
  await tool('Coret').click();
  await pick('Rata teks', 'Rata tengah');
  await pick('Jarak baris', 'Renggang');
  await pick('Huruf artikel', 'Klasik');
  await expect(tool('Huruf artikel')).toHaveText('Huruf: Klasik');

  // Pilihan bisa dibatalkan dan diulang.
  await tool('Urungkan').click();
  await expect(tool('Huruf artikel')).toHaveText('Huruf: Koran');
  await tool('Ulangi').click();
  await expect(tool('Huruf artikel')).toHaveText('Huruf: Klasik');

  await page.keyboard.press('Control+End');
  await tool('Garis pemisah').click();
  await tool('Daftar bernomor').click();
  await page.keyboard.type('pertama');
  await expect(body.locator('ol li')).toHaveText('pertama');
  await saved();
  await page.reload();
  await expect(tool('Huruf artikel')).toHaveText('Huruf: Klasik');

  await publish(page);
  await page.getByRole('link', { name: 'Lihat artikel' }).click();
  const article = page.getByRole('article');
  await expect(article).toHaveAttribute('data-font', 'classic');
  const first = article.locator('p[data-align="center"][data-spacing="loose"]');
  await expect(first).toHaveText('Teks penting');
  for (const part of ['[data-color="blue"]', 'mark[data-highlight="yellow"]', '[data-size="large"]', 'u', 's']) {
    await expect(first.locator(part), part).toHaveText('penting');
  }
  await expect(first).toHaveCSS('font-family', /Newsreader/);
  await expect(first).toHaveCSS('text-align', 'center');
  await expect(article.locator('hr')).toHaveCount(1);
  await expect(article.locator('ol li')).toHaveText('pertama');
  await expect(article).toContainText('1 menit baca');
});

test('paragraf bisa dibuat rata kanan kiri', async ({ page }) => {
  const { tool } = editor(page);
  await writeArticle(page, 'Uji rata', 'Kalimat panjang yang diulang. '.repeat(12));
  await tool('Rata teks').click();
  await page.getByRole('menuitemradio', { name: 'Rata kanan kiri' }).click();
  await publish(page);
  await page.getByRole('link', { name: 'Lihat artikel' }).click();
  await expect(page.locator('article p[data-align]')).toHaveCSS('text-align', 'justify');
});

test('menekan tombol Kode lagi mengembalikan baris tanpa menyambungnya', async ({ page }) => {
  const { body, tool } = editor(page);
  await writeArticle(page, 'Uji kode', 'baris satu');
  await tool('Kode').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('baris dua');
  await expect(body.locator('pre')).toHaveText('baris satu\nbaris dua');
  await tool('Kode').click();
  await expect(body.locator('pre')).toHaveCount(0);
  await expect(body.locator('p').first().locator('br')).toHaveCount(1);
});

test('tautan bisa dipasang, diubah, dan dilepas tanpa menulis kode', async ({ page }) => {
  const { body, tool, saved } = editor(page);
  const address = page.getByLabel('Alamat tautan');
  await writeArticle(page, 'Uji tautan', 'Baca dokumentasi');
  await page.keyboard.press('Control+Shift+ArrowLeft');
  await tool('Tautan').click();
  await address.fill('bukan alamat');
  await address.press('Enter');
  await expect(page.getByRole('alert')).toHaveText(/Alamat ini belum lengkap/);
  await address.fill('contoh.com');
  await address.press('Enter');
  const link = body.getByRole('link');
  await expect(link).toHaveText('dokumentasi');
  await expect(link).toHaveAttribute('href', 'https://contoh.com');

  // Tanpa teks terpilih, alamatnya sendiri yang disisipkan, dan ketikan berikutnya bukan tautan.
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' ');
  await tool('Tautan').click();
  await address.fill('nama@contoh.com');
  await page.getByRole('button', { name: 'Pasang' }).click();
  await page.keyboard.type(' lalu main.cc');
  await expect(link).toHaveText(['dokumentasi', 'nama@contoh.com']);

  await link.first().click();
  await tool('Tautan').click();
  await expect(address).toHaveValue('https://contoh.com');
  await page.getByRole('button', { name: 'Lepas tautan' }).click();
  await expect(link).toHaveText(['nama@contoh.com']);
  await saved();
});

test('gambar bisa diunggah, ditempel, dan dijatuhkan ke dalam tulisan', async ({ page }) => {
  const { body, tool } = editor(page);
  await writeArticle(page, 'Uji gambar', 'Sebelum gambar.');

  const chooser = page.waitForEvent('filechooser');
  await tool('Gambar').click();
  await (await chooser).setFiles(COVER);
  await expect(body.locator('figure')).toHaveCount(1);
  // Gambar baru langsung terpilih, jadi keterangannya bisa diisi.
  const panel = page.getByRole('group', { name: 'Gambar terpilih' });
  await panel.getByLabel('Teks alternatif gambar').fill('Garis kontur');
  await panel.getByLabel('Keterangan gambar').fill('Foto: penulis');
  await expect(body.locator('figcaption')).toHaveText('Foto: penulis');

  // Gambar kedua tidak menimpa gambar yang sedang terpilih.
  const drop = (type: 'paste' | 'drop', width: number) =>
    body.evaluate(
      async (element, { type, width }) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = width / 2;
        canvas.getContext('2d')?.fillRect(0, 0, width / 2, width / 4);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
        const transfer = new DataTransfer();
        transfer.items.add(new File([blob ?? ''], 'gambar.png', { type: 'image/png' }));
        const box = element.lastElementChild?.getBoundingClientRect();
        element.dispatchEvent(
          type === 'paste'
            ? new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true })
            : new DragEvent('drop', {
                dataTransfer: transfer,
                bubbles: true,
                cancelable: true,
                clientX: (box?.x ?? 0) + 5,
                clientY: (box?.y ?? 0) + 5,
              }),
        );
      },
      { type, width },
    );
  await drop('paste', 300);
  await expect(body.locator('figure')).toHaveCount(2);
  await drop('drop', 4000);
  await expect(body.locator('figure')).toHaveCount(3);

  await publish(page);
  await page.getByRole('link', { name: 'Lihat artikel' }).click();
  const images = page.getByRole('article').locator('figure img');
  await expect(images).toHaveCount(3);
  await expect(images.first()).toHaveAttribute('alt', 'Garis kontur');
  await expect(page.getByRole('article').locator('figcaption')).toHaveText(['Foto: penulis']);
  // Gambar 4000 piksel dikecilkan sebelum disimpan.
  const widths = await images.evaluateAll((items) =>
    Promise.all(
      items.map(async (item) => {
        const image = item as HTMLImageElement;
        image.loading = 'eager';
        await image.decode();
        return image.naturalWidth;
      }),
    ),
  );
  expect(widths.sort((a, b) => a - b)).toEqual([300, 1600, 1600]);
});

test('gambar tidak memotong kalimat dan tidak tertimpa ketikan berikutnya', async ({ page }) => {
  const { body, tool, saved } = editor(page);
  const blocks = () =>
    body.evaluate((element) =>
      Array.from(element.children, (child) => child.textContent.trim() || child.tagName),
    );
  const addImage = async () => {
    const chooser = page.waitForEvent('filechooser');
    await tool('Gambar').click();
    await (await chooser).setFiles(COVER);
  };

  await writeArticle(page, 'Uji sisip', 'Satu kalimat utuh.');
  await page.keyboard.press('Home');
  await page.keyboard.press('Control+ArrowRight');
  await addImage();
  await expect.poll(blocks).toEqual(['Satu kalimat utuh.', 'FIGURE', 'P']);
  await page.keyboard.type('Lanjut < menulis.');
  await expect.poll(blocks).toEqual(['Satu kalimat utuh.', 'FIGURE', 'Lanjut < menulis.']);

  // Enter, tombol Subjudul, dan tempel juga melanjutkan di bawah gambar.
  await body.locator('figure').click();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Setelah Enter.');
  await body.locator('figure').click();
  await tool('Subjudul').click();
  await page.keyboard.type('Subjudul baru');
  await body.locator('figure').click();
  await body.evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'Hasil tempel.');
    element.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  await expect
    .poll(blocks)
    .toEqual([
      'Satu kalimat utuh.',
      'FIGURE',
      'Hasil tempel.',
      'Subjudul baru',
      'Setelah Enter.',
      'Lanjut < menulis.',
    ]);
  await expect(body.getByRole('heading')).toHaveText('Subjudul baru');

  await body.locator('figure').click();
  await page.getByRole('button', { name: 'Hapus gambar', exact: true }).click();
  await expect(body.locator('figure')).toHaveCount(0);
  await saved();
});

test('berkas yang bukan gambar ditolak dengan pesan yang jelas', async ({ page }) => {
  const { tool } = editor(page);
  await writeArticle(page, 'Uji berkas', 'Isi.');
  const chooser = page.waitForEvent('filechooser');
  await tool('Gambar').click();
  await (await chooser).setFiles({ name: 'tugas.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  await expect(page.getByRole('alert')).toHaveText('Pakai gambar berformat JPG, PNG, atau WebP.');

  const cover = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Pilih gambar' }).click();
  await (await cover).setFiles({ name: 'rusak.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await expect(page.getByText('Berkas ini tidak bisa dibaca sebagai gambar.')).toBeVisible();
});

test('gambar utama tampil di artikel beserta teks alternatif dan keterangannya', async ({ page }) => {
  await writeArticle(page, 'Uji gambar utama', 'Isi.');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Pilih gambar' }).click();
  await (await chooser).setFiles(COVER);
  await page.getByLabel('Teks alternatif gambar').fill('Kontur biru');
  await page.getByLabel('Keterangan gambar').fill('Peta buatan sendiri');
  await publish(page);
  await page.getByRole('link', { name: 'Lihat artikel' }).click();
  await expect(page.getByRole('img', { name: 'Kontur biru' })).toBeVisible();
  await expect(page.locator('figcaption')).toHaveText('Peta buatan sendiri');
});

test('alamat artikel dirapikan, dibuat unik, dan memberi tahu bila tautan lama putus', async ({ page }) => {
  const { title, slug, saved } = editor(page);
  await page.goto('/admin/editor/');
  await title.fill('Belajar C++ dari pesan galat');
  await expect(slug).toHaveValue('belajar-cpp-dari-pesan-galat-2');
  await slug.fill('Alamat Saya Sendiri!');
  await slug.blur();
  await expect(slug).toHaveValue('alamat-saya-sendiri');
  await title.fill('Judul lain');
  await expect(slug).toHaveValue('alamat-saya-sendiri');
  await slug.fill('');
  await slug.blur();
  await expect(slug).toHaveValue('judul-lain');
  await saved();

  await page.goto('/admin/editor/?id=contoh-1');
  await slug.fill('alamat-baru');
  await expect(page.getByText('Tautan lama ke artikel ini tidak berlaku lagi')).toBeVisible();
});

test('pindah halaman saat baru selesai mengetik tidak menghilangkan tulisan', async ({ page }) => {
  const { title } = editor(page);
  await page.goto('/admin/editor/');
  await title.fill('Hampir hilang');
  await page.getByRole('navigation', { name: 'Dashboard' }).getByRole('link', { name: 'Artikel' }).click();
  await expect(page).toHaveURL('/admin/');
  await expect(page.getByText('Hampir hilang')).toBeVisible();
});

test('penyimpanan penuh ditampilkan, dan tulisan tetap ada untuk dicoba lagi', async ({
  page,
  context,
}) => {
  const { title, body, status, saved } = editor(page);
  const full = /^Draft belum tersimpan\. Penyimpanan browser penuh\./;
  const browser = await context.newCDPSession(page);
  const setQuota = (quotaSize?: number) =>
    browser.send('Storage.overrideQuotaForOrigin', { origin: 'http://localhost:4399', quotaSize });

  await setQuota(1);
  await page.goto('/admin/editor/');
  await title.fill('Penuh sejak awal');
  await expect(status).toHaveText(full);
  await setQuota(200_000);
  await page.getByRole('button', { name: 'Coba simpan lagi' }).click();
  await saved();

  // Gambar berisi titik acak tidak bisa dimampatkan, jadi melewati batas 200 KB.
  await body.evaluate(async (element) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1000;
    const context = canvas.getContext('2d');
    const noise = context?.createImageData(1000, 1000);
    noise?.data.forEach((_, index) => {
      noise.data[index] = index % 4 === 3 ? 255 : Math.random() * 255;
    });
    if (noise) context?.putImageData(noise, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([blob ?? ''], 'acak.png', { type: 'image/png' }));
    element.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  await expect(status).toHaveText(full);
  await expect(body.locator('figure')).toHaveCount(1);

  await setQuota();
  await page.getByRole('button', { name: 'Coba simpan lagi' }).click();
  await saved();
  await page.reload();
  await expect(title).toHaveValue('Penuh sejak awal');
  await expect(body.locator('figure')).toHaveCount(1);
});

test('artikel yang sama di dua tab tidak saling menimpa', async ({ page, context }) => {
  const first = editor(page);
  await page.goto('/admin/editor/?id=contoh-draft');
  const other = await context.newPage();
  const second = editor(other);
  await other.goto('/admin/editor/?id=contoh-draft');

  await second.title.fill('Judul dari tab kedua');
  await second.saved();
  // Tab pertama memakai versi terbaru, jadi suntingan berikutnya tidak menghapusnya.
  await expect(first.title).toHaveValue('Judul dari tab kedua');
  await first.body.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' Tambahan.');
  await first.saved();
  await other.reload();
  await expect(second.title).toHaveValue('Judul dari tab kedua');
  await expect(second.body).toContainText('Tambahan.');
});
