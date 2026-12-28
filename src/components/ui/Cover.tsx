import type { Cover as CoverData } from '../../data';
import { pictureAddress } from '../../lib/picture-address';
import { safeImageSource } from '../../lib/safe-url';
import styles from './Cover.module.css';
import { Comma } from './Logo';

interface Props {
  cover: CoverData | null;
  /** Isi hanya bila gambar membawa informasi. Di dalam kartu, judul sudah cukup. */
  alt?: string;
  /** Untuk gambar yang langsung terlihat saat halaman dibuka. */
  priority?: boolean;
}

/** Gambar utama artikel. Perbandingan sisinya diatur induknya lewat --cover-ratio. */
export function Cover({ cover, alt = '', priority = false }: Props) {
  const src = safeImageSource(cover?.src);
  if (!cover || !src) {
    return (
      <div className={styles.empty}>
        <Comma className={styles.comma} />
      </div>
    );
  }
  return (
    <img
      className={styles.cover}
      src={pictureAddress(src)}
      width={cover.width}
      height={cover.height}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
    />
  );
}
