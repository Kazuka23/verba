import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import sharp from 'sharp';
import { PROJECT, storedPicture } from './src/data/supabase/project';
import { SHARE_SIZE } from './src/lib/share-image';

/** Alamat Supabase yang dipakai build ini. Hanya test yang menggantinya. */
export const apiUrl = () => process.env.PUBLIC_SUPABASE_URL ?? PROJECT.url;

const PICTURE = /\/gambar\/([0-9a-f-]{36}\.(?:webp|jpg|png))/g;

/** Nama berkas semua gambar unggahan yang dipakai di halaman-halaman ini. */
export function findPictures(pages: string[]): string[] {
  return [...new Set(pages.flatMap((page) => [...page.matchAll(PICTURE)].map(([, name]) => name ?? '')))];
}

/**
 * Menyalin gambar artikel terbit ke hasil build, supaya situs tetap utuh
 * walaupun Supabase sedang mati. Bila ada yang gagal, build dihentikan.
 */
export function publishedPictures(): AstroIntegration {
  return {
    name: 'published-pictures',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const files = await readdir(root, { recursive: true });
        const pages = await Promise.all(
          files
            .filter((file) => file.endsWith('.html'))
            .map((file) => readFile(join(root, file), 'utf8')),
        );

        const names = findPictures(pages);
        if (names.length > 0) await mkdir(join(root, 'gambar'), { recursive: true });
        for (const name of names) await writeFile(join(root, 'gambar', name), await download(name));
        logger.info(`${names.length} gambar artikel disalin`);

        const shared = names.filter((name) => {
          const target = `/bagikan/${name.replace(/\.\w+$/, '')}.jpg`;
          return pages.some((page) => page.includes(target));
        });
        if (shared.length > 0) await mkdir(join(root, 'bagikan'), { recursive: true });
        for (const name of shared) {
          await sharp(join(root, 'gambar', name))
            .resize({ ...SHARE_SIZE, fit: 'cover' })
            .flatten({ background: '#fff' })
            .jpeg({ quality: 80 })
            .toFile(join(root, 'bagikan', name.replace(/\.\w+$/, '.jpg')));
        }

        // Gambar contoh hanya diperlukan oleh artikel contoh.
        if (!pages.some((page) => page.includes('/contoh/'))) {
          await rm(join(root, 'contoh'), { recursive: true, force: true });
        }
      },
    },
  };
}

async function download(name: string): Promise<Uint8Array> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(storedPicture(apiUrl(), name));
      if (!response.ok) throw new Error(`Supabase menjawab ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      if (attempt >= 4) throw new Error(`Gambar ${name} tidak bisa diambil.`, { cause: error });
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}
