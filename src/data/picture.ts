import { DataError } from './types';

const MAX_SIDE = 1600;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface PreparedPicture {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Mengecilkan gambar sebelum disimpan. Gambar selalu ditulis ulang, jadi data
 * tersembunyi di dalam foto (misalnya lokasi GPS) ikut hilang.
 */
export async function preparePicture(file: File): Promise<PreparedPicture> {
  if (!PICTURE_TYPES.includes(file.type)) {
    throw new DataError('Pakai gambar berformat JPG, PNG, atau WebP.');
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new DataError('Ukuran gambar maksimal 20 MB.');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new DataError('Berkas ini tidak bisa dibaca sebagai gambar.');
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let blob = await encode(canvas, 'image/webp', 0.82);
  if (context && blob?.type !== 'image/webp') {
    // Safari belum bisa menulis WebP. JPEG tidak mengenal transparan, jadi beri alas putih.
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    blob = await encode(canvas, 'image/jpeg', 0.85);
  }
  if (!context || !blob) throw new DataError('Gambar ini gagal diproses. Coba gambar lain.');
  return { blob, width, height };
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}
