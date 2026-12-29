// @vitest-environment node
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { sharePicture } from '../../published-pictures';

/** Gambar biru dengan pita merah di tepi atas, untuk mengetahui apakah tepinya terpotong. */
async function picture(width: number, height: number) {
  const file = join(await mkdtemp(join(tmpdir(), 'bagikan-')), 'uji.png');
  const band = { create: { width, height: Math.round(height / 10), channels: 3 as const, background: 'red' } };
  await sharp({ create: { width, height, channels: 3, background: 'blue' } })
    .composite([{ input: await sharp(band).png().toBuffer(), top: 0, left: 0 }])
    .png()
    .toFile(file);
  return file;
}

/** Warna merah di tengah tepi atas hasilnya. */
async function topRed(result: Uint8Array) {
  const { data, info } = await sharp(result).raw().toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([1200, 630]);
  return data[(10 * info.width + info.width / 2) * info.channels] ?? 0;
}

it('menampilkan poster tegak secara utuh, dan memenuhi bingkai untuk gambar mendatar', async () => {
  expect(await topRed(await sharePicture(await picture(1131, 1600)))).toBeGreaterThan(200);
  expect(await topRed(await sharePicture(await picture(1400, 1000)))).toBeLessThan(60);
});
