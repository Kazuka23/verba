import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { cspHashes } from './csp-hashes';
import { publishedPictures } from './published-pictures';

export default defineConfig({
  // Alamat resmi situs, dipakai RSS dan tag canonical.
  site: 'https://verba.my.id',
  output: 'static',
  integrations: [react(), publishedPictures(), cspHashes()],
  vite: {
    build: {
      // Warna light-dark() diterjemahkan saat build, supaya tetap tampil di HP lama.
      cssTarget: ['chrome100', 'edge100', 'firefox100', 'safari15.4'],
    },
  },
});
