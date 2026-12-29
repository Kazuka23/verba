import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { cspHashes } from './csp-hashes';
import { publishedPictures } from './published-pictures';

export default defineConfig({
  // Alamat resmi situs, dipakai RSS dan tag canonical.
  site: 'https://verba.my.id',
  output: 'static',
  integrations: [react(), publishedPictures(), cspHashes()],
});
