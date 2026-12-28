import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { cspHashes } from './csp-hashes';
import { publishedPictures } from './published-pictures';

export default defineConfig({
  // Dipakai untuk alamat lengkap di RSS. Isi SITE_URL bila situs punya domain sendiri.
  site: process.env.SITE_URL ?? 'https://verba-syaban.pages.dev',
  output: 'static',
  integrations: [react(), publishedPictures(), cspHashes()],
});
