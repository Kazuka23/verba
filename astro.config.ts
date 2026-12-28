import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { cspHashes } from './csp-hashes';

export default defineConfig({
  // Dipakai untuk alamat lengkap di RSS. Isi SITE_URL saat situs punya domain.
  site: process.env.SITE_URL ?? 'http://localhost:4321',
  output: 'static',
  integrations: [react(), cspHashes()],
});
