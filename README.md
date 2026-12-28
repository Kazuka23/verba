# verba

Situs artikel Verba Syaban. Dibuat dengan Astro (statis), React, TypeScript, dan CSS Modules.

Saat ini situs berjalan dalam **mode demo**: artikel yang ditulis di dashboard hanya tersimpan di browser yang dipakai menulis. Pengunjung lain tetap melihat artikel contoh.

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
| `npm run build`     | Membuat situs siap unggah di folder `dist/`            |
| `npm run preview`   | Membuka hasil build                                    |
| `npm run typecheck` | Memeriksa tipe                                         |
| `npm run lint`      | Memeriksa aturan penulisan kode                        |
| `npm run test`      | Unit test                                              |
| `npm run test:e2e`  | Test di browser, jalankan `npm run build` lebih dulu   |
| `npm run check`     | Semua pemeriksaan di atas secara berurutan             |

Test di browser butuh Chromium. Pasang sekali saja:

```bash
npx playwright install chromium
```

`npm install` menampilkan 6 peringatan keamanan dari `svgo`, alat di dalam Astro yang hanya bekerja saat build. Jangan jalankan `npm audit fix --force`, karena perintah itu menurunkan Astro ke versi 5 dan merusak proyek.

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
- `index.ts`: memilih sumber data yang dipakai.
- `demo/`: sumber mode demo. Artikel contoh ada di `samples.ts`, tulisan pengguna di IndexedDB.

Setiap artikel punya dua salinan: `draft` yang diubah autosave, dan `live` yang dilihat pembaca. Suntingan pada artikel terbit baru terlihat setelah tombol Perbarui ditekan.

Halaman publik dibuat saat build. Artikel yang terbit setelah build ditampilkan lewat `404.html`, jadi hosting harus menyajikan berkas itu untuk alamat yang tidak ditemukan.

## Pindah ke Supabase nanti

1. Buat `src/data/supabase/source.ts` yang memenuhi `DataSource`, dengan `mode: 'live'`.
2. Ganti nilai `data` di `src/data/index.ts`.
3. Buat `changedSinceBuild()` selalu mengembalikan `true` dan isi `changeKey` dengan `null`, supaya artikel baru langsung terlihat tanpa build ulang.
4. Hubungkan `onChange` ke Supabase Realtime. Editor memakainya agar dua tab yang membuka artikel yang sama tidak saling menimpa.
5. Pasang login untuk `/admin` dan Row Level Security di Supabase. Mode demo tidak punya login, dan situs statis tidak bisa menyembunyikan halaman admin, jadi penjaganya harus di database.

## Sebelum situs dibuka untuk umum

- Isi variabel lingkungan `SITE_URL` di pengaturan hosting dengan alamat situs, misalnya `https://alamat-situs.com`. Tanpa itu, tautan di RSS mengarah ke `localhost`.
- Hapus `noindex` di `src/layouts/BaseLayout.astro` supaya situs bisa muncul di mesin pencari.
