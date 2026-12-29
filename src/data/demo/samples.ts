import type { ArticleRecord, Category, ContentNode, Cover } from '../types';

/*
 * Artikel contoh dari folder referensi. Judul, tanggal, rubrik, dan gambar
 * mengikuti referensi. Hanya artikel pertama yang isinya ada di sana, isi
 * artikel lain ditulis sebagai pengisi.
 */

const text = (value: string): ContentNode => ({ type: 'text', text: value });
const p = (value: string): ContentNode => ({ type: 'paragraph', content: [text(value)] });
const h2 = (value: string): ContentNode => ({
  type: 'heading',
  attrs: { level: 2 },
  content: [text(value)],
});
const quote = (value: string): ContentNode => ({ type: 'blockquote', content: [p(value)] });
const items = (values: string[]): ContentNode[] =>
  values.map((value) => ({ type: 'listItem', content: [p(value)] }));
const ul = (...values: string[]): ContentNode => ({ type: 'bulletList', content: items(values) });
const ol = (...values: string[]): ContentNode => ({
  type: 'orderedList',
  attrs: { start: 1, type: null },
  content: items(values),
});
const code = (value: string): ContentNode => ({
  type: 'codeBlock',
  attrs: { language: null },
  content: [text(value)],
});
const doc = (...content: ContentNode[]): ContentNode => ({ type: 'doc', content });

function cover(number: number, alt: string, caption = 'Gambar contoh.'): Cover {
  return { src: `/contoh/gambar-${number}.webp`, width: 1600, height: 900, alt, caption };
}

export const sampleCategories: Category[] = [
  { id: 'opini', name: 'Opini', slug: 'opini' },
  { id: 'teknologi', name: 'Teknologi', slug: 'teknologi' },
  { id: 'sains', name: 'Sains', slug: 'sains' },
  { id: 'ekonomi', name: 'Ekonomi', slug: 'ekonomi' },
];

interface Sample {
  id: string;
  publishedAt: string | null;
  slug: string;
  title: string;
  summary: string;
  categoryId: string;
  cover: Cover | null;
  headline?: boolean;
  pick?: boolean;
  content: ContentNode;
}

const samples: Sample[] = [
  {
    id: 'contoh-1',
    publishedAt: '2026-12-28T08:00:00+07:00',
    slug: 'sekolah-mengajari-kita-menjawab',
    title: 'Sekolah mengajari kita menjawab, jarang mengajari kita bertanya',
    summary:
      'Nilai ujian mengukur seberapa cepat kita menemukan jawaban yang sudah ada. Rasa ingin tahu butuh ruang yang berbeda.',
    categoryId: 'opini',
    cover: cover(1, 'Garis kontur berwarna biru tua', 'Keterangan gambar ditulis di sini.'),
    headline: true,
    pick: true,
    content: doc(
      p(
        'Di kelas, tangan yang terangkat hampir selalu milik orang yang sudah tahu jawabannya. Jarang sekali ada yang mengangkat tangan untuk mengatakan bahwa ia belum mengerti.',
      ),
      p(
        'Kebiasaan itu terbentuk pelan-pelan. Soal datang bersama kunci jawaban, dan nilai datang dari seberapa dekat kita dengan kunci itu. Pertanyaan yang tidak ada di lembar soal terasa seperti gangguan.',
      ),
      h2('Bertanya juga keterampilan'),
      p(
        'Pertanyaan yang baik memaksa kita memisahkan hal yang sudah dipahami dari hal yang baru dikira paham. Itu sebabnya bertanya sering terasa lebih berat daripada menjawab.',
      ),
      quote('Kunci jawaban menutup percakapan. Pertanyaan yang baik membukanya.'),
      p(
        'Memulainya tidak perlu rumit. Tutup setiap pelajaran dengan satu pertanyaan yang belum terjawab, lalu bawa ke pertemuan berikutnya.',
      ),
    ),
  },
  {
    id: 'contoh-2',
    publishedAt: '2026-12-27T08:00:00+07:00',
    slug: 'kode-buatan-ai-perlu-pembaca-manusia',
    title: 'Kode buatan AI tetap perlu pembaca manusia',
    summary:
      'AI bisa menulis fungsi dalam hitungan detik. Memastikan fungsi itu benar tetap pekerjaan orang yang memakainya.',
    categoryId: 'teknologi',
    cover: cover(2, 'Garis kontur melingkar berwarna biru di atas krem'),
    content: doc(
      p(
        'Minta asisten AI menulis fungsi pengurutan, dan hasilnya muncul dalam beberapa detik. Kodenya rapi, nama variabelnya masuk akal, dan contoh yang kita berikan lolos semua.',
      ),
      p(
        'Masalahnya sering ada pada contoh yang tidak kita berikan. Apa yang terjadi kalau daftarnya kosong? Bagaimana kalau ada dua angka yang sama? Kode yang tampak selesai bisa salah diam-diam pada kasus seperti itu.',
      ),
      h2('Yang perlu diperiksa'),
      ul(
        'Masukan yang tidak biasa, seperti daftar kosong, angka negatif, atau teks yang sangat panjang.',
        'Baris yang tidak bisa kita jelaskan dengan kata-kata sendiri.',
        'Pustaka yang dipanggil. Pastikan pustaka itu benar-benar ada dan masih dirawat.',
      ),
      p(
        'Kalau ada baris yang tidak bisa dijelaskan, jangan dipakai dulu. Tanyakan lagi, cari di dokumentasi, atau tulis ulang dengan cara yang lebih sederhana.',
      ),
      quote('Kode yang tidak dipahami siapa pun adalah utang, sekalipun hari ini berjalan lancar.'),
      p(
        'AI mempercepat pengetikan. Tanggung jawab atas hasilnya tetap ada pada orang yang memakainya.',
      ),
    ),
  },
  {
    id: 'contoh-3',
    publishedAt: '2026-12-26T08:00:00+07:00',
    slug: 'langit-bandung-cepat-mendung',
    title: 'Mengapa langit Bandung cepat mendung selepas tengah hari',
    summary:
      'Pagi cerah, sore hujan. Bentuk kota yang menyerupai mangkuk ikut menjelaskan kebiasaan cuaca itu.',
    categoryId: 'sains',
    cover: cover(3, 'Garis kontur biru gelap dengan bagian terang di sisi kiri'),
    pick: true,
    content: doc(
      p(
        'Banyak orang Bandung hafal polanya. Pagi terang, lalu awan menebal setelah jam makan siang. Di musim hujan, payung lebih sering terpakai pada sore hari.',
      ),
      p(
        'Sebagian jawabannya ada pada bentuk permukaan. Bandung berada di cekungan yang dikelilingi pegunungan.',
      ),
      h2('Dari lereng ke awan'),
      p(
        'Sejak pagi, matahari menghangatkan lereng gunung. Udara di dekat lereng ikut hangat, menjadi lebih ringan, lalu bergerak naik sambil membawa uap air.',
      ),
      p(
        'Semakin tinggi, udara semakin dingin. Uap air di dalamnya mengembun menjadi titik-titik air, dan kumpulan titik air itulah yang kita lihat sebagai awan. Prosesnya butuh waktu, jadi awan tebal baru terlihat setelah siang.',
      ),
      h2('Amati sendiri'),
      p(
        'Coba foto langit dari tempat yang sama pada pukul 08.00, 11.00, dan 14.00 selama dua minggu. Catat juga hari apa saja yang akhirnya hujan. Catatan sesederhana itu sudah cukup untuk melihat polanya.',
      ),
    ),
  },
  {
    id: 'contoh-4',
    publishedAt: '2026-12-24T08:00:00+07:00',
    slug: 'uang-saku-inflasi-dan-batagor',
    title: 'Uang saku, inflasi, dan harga seporsi batagor',
    summary:
      'Uang saku tetap, harga jajanan naik. Dari situ kita bisa memahami inflasi tanpa membuka buku tebal.',
    categoryId: 'ekonomi',
    cover: cover(4, 'Garis kontur biru muda dengan bagian gelap di atas'),
    content: doc(
      p(
        'Misalkan uang saku sehari Rp20.000 dan seporsi batagor Rp10.000. Uang itu cukup untuk dua porsi. Beberapa bulan kemudian harga batagor menjadi Rp12.000, sementara uang saku tetap. Sekarang uang yang sama hanya cukup untuk satu porsi dan kembalian Rp8.000.',
      ),
      p(
        'Jumlah rupiah di dompet tidak berubah. Yang menyusut adalah barang yang bisa dibeli dengannya. Ekonom menyebutnya daya beli.',
      ),
      h2('Satu harga naik belum tentu inflasi'),
      p(
        'Inflasi adalah kenaikan harga secara umum yang berlangsung terus. Kalau hanya batagor yang naik karena ikan sedang mahal, itu kenaikan harga satu barang. Kalau ongkos angkot, buku tulis, dan beras ikut naik, barulah kita bicara inflasi.',
      ),
      h2('Hitung versi sendiri'),
      p(
        'Tulis lima barang yang paling sering dibeli beserta harganya hari ini. Simpan daftar itu, lalu periksa lagi tiga bulan kemudian. Selisihnya adalah kenaikan harga menurut dompet sendiri.',
      ),
      p('Semua harga di tulisan ini hanya angka misalan.'),
    ),
  },
  {
    id: 'contoh-5',
    publishedAt: '2026-12-22T08:00:00+07:00',
    slug: 'belajar-cpp-dari-pesan-galat',
    title: 'Belajar C++ dari pesan galat',
    summary: 'Kompilator sering sudah menunjukkan letak masalahnya. Kita tinggal belajar membacanya.',
    categoryId: 'teknologi',
    cover: cover(5, 'Garis kontur abu-abu dari gelap ke terang'),
    pick: true,
    content: doc(
      p(
        'Layar penuh pesan galat biasanya membuat pemula langsung menutup terminal. Padahal pesan itu petunjuk paling cepat yang kita punya. Perhatikan program pendek ini.',
      ),
      code(
        [
          '#include <iostream>',
          'using namespace std;',
          '',
          'int main() {',
          '    int jumlah = 5',
          '    cout << jumlah << endl;',
          '}',
        ].join('\n'),
      ),
      p('Kompilator g++ menjawab seperti ini.'),
      code(
        [
          "jumlah.cpp:6:5: error: expected ',' or ';' before 'cout'",
          '    6 |     cout << jumlah << endl;',
          '      |     ^~~~',
        ].join('\n'),
      ),
      h2('Cara membacanya'),
      ol(
        'Mulai dari galat pertama. Galat berikutnya sering hanya akibat dari yang pertama.',
        'Lihat nama berkas dan nomor barisnya. Di sini baris 6, kolom 5.',
        'Periksa juga baris sebelumnya. Titik koma yang hilang di baris 5 baru terasa di baris 6.',
      ),
      p(
        'Tambahkan titik koma setelah angka 5, kompilasi lagi, dan program mencetak 5. Satu pesan galat selesai, satu aturan C++ ikut teringat.',
      ),
    ),
  },
  {
    id: 'contoh-6',
    publishedAt: '2026-12-20T08:00:00+07:00',
    slug: 'klub-sekolah-bukan-pabrik-sertifikat',
    title: 'Klub sekolah bukan pabrik sertifikat',
    summary: 'Yang tersisa setelah acara selesai adalah orang-orangnya.',
    categoryId: 'opini',
    cover: cover(6, 'Garis kontur putih dan krem dengan lingkaran biru'),
    content: doc(
      p(
        'Setiap akhir semester ada pertanyaan yang sama di banyak klub: sudah dapat berapa sertifikat? Pertanyaan itu wajar, karena sertifikat mudah dihitung dan mudah disimpan di map.',
      ),
      p(
        'Ada hal lain yang lebih sulit dihitung. Siapa yang akhirnya berani bicara di depan kelas? Siapa yang belajar mengatur jadwal, gagal, lalu mencoba lagi di acara berikutnya?',
      ),
      h2('Ukuran yang lebih jujur'),
      p(
        'Sebuah klub bisa disebut berhasil kalau anggota barunya mampu menjalankan acara tanpa terus bertanya kepada kakak kelas. Artinya ada pengetahuan yang berpindah tangan.',
      ),
      quote('Tanyakan apa yang sekarang bisa dikerjakan anggota, dan semester lalu belum.'),
      p(
        'Sertifikat tetap boleh dicari. Taruh saja di urutan setelah satu pertanyaan sederhana: apa yang mau kita kerjakan bersama semester ini?',
      ),
    ),
  },
  {
    id: 'contoh-7',
    publishedAt: '2026-12-18T08:00:00+07:00',
    slug: 'sungai-kecil-menyimpan-data',
    title: 'Sungai kecil di belakang sekolah menyimpan data',
    summary: 'Botol bekas, termometer, dan catatan harian sudah cukup untuk memulai.',
    categoryId: 'sains',
    cover: cover(7, 'Garis kontur biru dengan beberapa bagian putih'),
    pick: true,
    content: doc(
      p(
        'Sungai kecil jarang dianggap menarik. Airnya keruh, tepinya berlumpur, dan orang lewat begitu saja. Kalau diamati pada jam yang sama setiap hari, perubahannya mulai terlihat.',
      ),
      h2('Alat yang dibutuhkan'),
      ul(
        'Botol plastik bening bekas untuk mengambil contoh air.',
        'Termometer.',
        'Buku catatan dan pensil.',
      ),
      p(
        'Ambil air dari titik yang sama, ukur suhunya, lalu taruh botol di depan kertas bergaris. Kalau garisnya masih terlihat jelas, airnya cukup jernih. Tulis hasilnya bersama tanggal, jam, dan cuaca.',
      ),
      p(
        'Satu catatan belum banyak artinya. Tiga puluh catatan bisa menunjukkan apakah air selalu keruh sehari setelah hujan. Dari situ muncul pertanyaan berikutnya: tanah dari mana yang terbawa?',
      ),
      h2('Utamakan keselamatan'),
      p('Pergilah bersama teman, jangan turun saat air deras, dan cuci tangan setelah selesai.'),
    ),
  },
  {
    id: 'contoh-8',
    publishedAt: '2026-12-15T08:00:00+07:00',
    slug: 'apa-yang-dijual-warung-kopi',
    title: 'Apa yang sebenarnya dijual warung kopi',
    summary: 'Kopi hanya sebagian dari harga yang kita bayar.',
    categoryId: 'ekonomi',
    cover: cover(8, 'Garis kontur biru tua dengan lingkaran terang di kanan atas'),
    content: doc(
      p(
        'Segelas es kopi susu bisa dibuat di rumah dengan biaya lebih murah. Meski begitu, kursi di warung kopi tetap penuh, terutama menjelang ujian.',
      ),
      p(
        'Berarti ada hal lain yang ikut dibeli: meja yang lapang, colokan listrik, Wi-Fi, dan suasana yang membuat orang betah mengerjakan tugas.',
      ),
      h2('Biaya yang tidak tertulis di menu'),
      p(
        'Pemilik warung membayar sewa dan gaji, baik ketika warung ramai maupun sepi. Biaya seperti ini disebut biaya tetap. Setiap gelas yang terjual ikut menanggung sebagian kecil darinya.',
      ),
      p(
        'Pelanggan yang memesan satu gelas lalu duduk empat jam menjadi kasus yang menarik. Kursinya terpakai selama itu, tetapi yang ikut menanggung biaya tetap hanya satu gelas.',
      ),
      p(
        'Lain kali mampir, perhatikan cara warung menyiasatinya. Ada yang membatasi waktu duduk, ada pula yang menambah makanan ringan di menu.',
      ),
    ),
  },
  {
    id: 'contoh-draft',
    publishedAt: null,
    slug: 'cara-membaca-grafik',
    title: 'Cara membaca grafik tanpa tertipu',
    summary: 'Grafik yang datanya benar pun bisa menyesatkan kalau sumbunya tidak diperhatikan.',
    categoryId: 'sains',
    cover: null,
    content: doc(
      p(
        'Dua grafik bisa memakai angka yang sama dan memberi kesan berlawanan. Penyebabnya sering sederhana: sumbu tegaknya tidak dimulai dari nol.',
      ),
      h2('Periksa sumbunya dulu'),
      p('Bagian ini belum selesai ditulis.'),
    ),
  },
];

/** Salinan baru setiap kali dipanggil. Draft contoh selalu tampak disunting hari ini. */
export const SAMPLE_AUTHOR = 'Syaban Ibrahim';

export function sampleRecords(now = new Date()): ArticleRecord[] {
  return samples.map(({ id, publishedAt, headline = false, pick = false, ...rest }) => {
    const fields = { ...rest, headline, pick, sample: true };
    return {
      id,
      draft: structuredClone(fields),
      author: SAMPLE_AUTHOR,
      editedAt: publishedAt ?? now.toISOString(),
      live: publishedAt ? { fields, publishedAt } : null,
    };
  });
}
