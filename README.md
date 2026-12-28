# verba

Situs artikel Verba Syaban. Dibuat dengan Astro (statis), React, TypeScript, dan CSS Modules.

Artikel ditulis di dashboard `/admin/` dan disimpan di Supabase. Halaman pembaca berupa berkas statis di Cloudflare Pages, jadi tetap terbuka walaupun Supabase sedang mati.

## Menjalankan di komputer

Butuh Node.js 22.23.4 atau lebih baru.

```bash
npm install
```

```bash
npm run dev
```

Buka <http://localhost:4321> untuk situsnya dan <http://localhost:4321/admin/> untuk dashboard.

| Perintah            | Gunanya                                                |
| ------------------- | ------------------------------------------------------ |
| `npm run build`     | Membuat situs siap unggah di folder `dist/`, isinya dari Supabase |
| `npm run build:demo` | Sama, tetapi dengan artikel contoh dan tanpa server   |
| `npm run preview`   | Membuka hasil build di server lokal Cloudflare Pages   |
| `npm run typecheck` | Memeriksa tipe                                         |
| `npm run lint`      | Memeriksa aturan penulisan kode                        |
| `npm run test`      | Unit test                                              |
| `npm run test:e2e`  | Test di browser, jalankan `npm run build:demo` lebih dulu |
| `npm run test:live` | Test login dan penerbitan dengan server tiruan         |
| `npm run check`     | Semua pemeriksaan di atas secara berurutan             |

Test di browser butuh Chromium. Pasang sekali saja:

```bash
npx playwright install chromium
```

`npm install` menampilkan 6 peringatan keamanan dari `svgo`, alat di dalam Astro yang hanya bekerja saat build. Alat itu tidak ikut ke `dist/`, dan versi perbaikannya belum cocok dengan `svgo`. Jangan jalankan `npm audit fix --force`, karena perintah itu menurunkan Astro ke versi 5 dan merusak proyek.

## Susunan folder

| Folder            | Isinya                                                             |
| ----------------- | ------------------------------------------------------------------ |
| `src/pages`       | Alamat halaman. Isinya tipis, tampilannya ada di `src/components`   |
| `src/components`  | `site` halaman publik, `article` tampilan artikel, `admin` dashboard, `ui` bagian kecil |
| `src/data`        | Satu-satunya pintu data                                            |
| `src/lib`         | Logika tanpa tampilan: susunan beranda, tanggal, alamat, pencarian |
| `tests`           | `unit` dan `e2e`                                                   |
| `reference`       | Desain acuan. Tidak ikut masuk ke `dist/`, dan ada test yang menjaganya |

## Cara kerja data

Semua kode mengambil data dari `src/data`, dan ESLint menolak jalan lain. Isi modul itu:

- `types.ts`: kontrak `DataSource`, yaitu daftar hal yang harus bisa dilakukan tempat penyimpanan.
- `supabase/`: data asli. `project.ts` berisi alamat project, `read.ts` bacaan publik, `source.ts` sisanya.
- `demo/`: artikel contoh yang disimpan di browser, dipakai oleh test.

Di database ada dua tabel dengan isi yang sama bentuknya. `drafts` diubah oleh autosave dan hanya bisa dibaca admin. `articles` berisi versi yang dilihat pembaca, dan baru berubah saat tombol Terbitkan atau Perbarui ditekan.

Urutan penerbitan:

1. Dashboard memanggil fungsi database `publish_article`, yang menyalin draft ke `articles`.
2. Dashboard memanggil Edge Function `publish-site`, yang memeriksa bahwa pemanggilnya admin, lalu memanggil Deploy Hook Cloudflare.
3. Cloudflare menjalankan `npm run build`. Artikel dan gambarnya diambil dari Supabase dan menjadi berkas statis.

Bila Supabase tidak bisa dihubungi, build sengaja gagal dan versi lama tetap online.

## Menyiapkan dari awal

1. Jalankan `supabase/migrations` di project Supabase, lalu terbitkan `supabase/functions/publish-site`.
2. Di Supabase, buat satu user di Authentication dan matikan pendaftaran user baru.
3. Daftarkan user itu sebagai admin lewat SQL Editor: `insert into private.admins select id from auth.users where email = 'email-anda';`
4. Di Cloudflare Pages, buat Deploy Hook untuk branch `main`. Simpan alamatnya sebagai secret `PAGES_DEPLOY_HOOK` di Edge Functions Supabase. Jangan simpan di repo.

## Keamanan

- `public/_headers` berisi header untuk Cloudflare Pages. `npm run build` mengisi hash skrip dan gaya inline ke `dist/_headers`, jadi ubah hanya yang di `public/`.
- Header itu berlaku di `npm run preview` dan di test browser, tetapi tidak di `npm run dev`.
- Skrip, gambar, atau layanan dari situs lain diblokir, kecuali Supabase yang dipakai dashboard. Bila suatu saat dibutuhkan, izinkan alamatnya satu per satu di `public/_headers`.
- Gambar artikel hanya boleh dari situs ini atau hasil unggahan editor. Pemeriksanya ada di `src/lib/safe-url.ts`.

- Yang menjaga data adalah aturan di database, bukan formulir masuk. Ujiannya ada di `supabase/tests/access.sql`.

Aturan yang harus dijaga ada di `CLAUDE.md`.

## Pindah ke Supabase nanti

1. Buat `src/data/supabase/source.ts` yang memenuhi `DataSource`, dengan `mode: 'live'`.
2. Ganti nilai `data` di `src/data/index.ts`.
3. Buat `changedSinceBuild()` selalu mengembalikan `true` dan isi `changeKey` dengan `null`, supaya artikel baru langsung terlihat tanpa build ulang.
4. Hubungkan `onChange` ke Supabase Realtime. Editor memakainya agar dua tab yang membuka artikel yang sama tidak saling menimpa.
5. Pasang login untuk `/admin` dan Row Level Security di Supabase. Mode demo tidak punya login, dan situs statis tidak bisa menyembunyikan halaman admin, jadi penjaganya harus di database.
6. Izinkan alamat proyek Supabase di `connect-src` dan `img-src` pada `public/_headers`, dan alamat penyimpanan gambarnya di `safeImageSource`.

## Sebelum situs dibuka untuk umum

- Bila situs memakai domain sendiri, isi variabel lingkungan `SITE_URL` di Cloudflare dengan alamatnya. Tanpa itu, tautan di RSS mengarah ke `verba-syaban.pages.dev`.
- Hapus `noindex` di `src/layouts/BaseLayout.astro` supaya situs bisa muncul di mesin pencari.
