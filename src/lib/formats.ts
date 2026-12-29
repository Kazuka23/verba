/*
 * Pilihan format di editor. Yang disimpan di artikel hanya namanya, bukan warna
 * atau ukuran mentah, jadi tampilannya bisa menyesuaikan mode terang dan gelap.
 * Daftar yang sama diperiksa database, lihat private.is_known_format.
 */

export interface Option {
  /** Kosong berarti bawaan. */
  value: string;
  label: string;
}

export const COLORS: Option[] = [
  { value: '', label: 'Bawaan' },
  { value: 'red', label: 'Merah' },
  { value: 'orange', label: 'Jingga' },
  { value: 'green', label: 'Hijau' },
  { value: 'blue', label: 'Biru' },
  { value: 'gray', label: 'Abu-abu' },
];
export const HIGHLIGHTS: Option[] = [
  { value: '', label: 'Tanpa stabilo' },
  { value: 'yellow', label: 'Kuning' },
  { value: 'green', label: 'Hijau' },
  { value: 'blue', label: 'Biru' },
  { value: 'pink', label: 'Merah muda' },
];
export const SIZES: Option[] = [
  { value: 'small', label: 'Kecil' },
  { value: '', label: 'Normal' },
  { value: 'large', label: 'Besar' },
];
export const ALIGNMENTS: Option[] = [
  { value: '', label: 'Rata kiri' },
  { value: 'center', label: 'Rata tengah' },
  { value: 'right', label: 'Rata kanan' },
  { value: 'justify', label: 'Rata kanan kiri' },
];
export const SPACINGS: Option[] = [
  { value: 'tight', label: 'Rapat' },
  { value: '', label: 'Normal' },
  { value: 'loose', label: 'Renggang' },
];
export const FONTS: Option[] = [
  { value: '', label: 'Koran' },
  { value: 'classic', label: 'Klasik' },
  { value: 'modern', label: 'Modern' },
];

/** Nilai yang dikenal, atau undefined supaya atributnya tidak ditulis sama sekali. */
export function knownValue(options: Option[], value: unknown): string | undefined {
  return options.find((option) => option.value !== '' && option.value === value)?.value;
}
