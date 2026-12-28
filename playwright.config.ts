import { defineConfig } from '@playwright/test';

const port = 4399;

/** Test berjalan dengan artikel contoh, jadi jalankan `npm run build:demo` lebih dulu. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  },
  webServer: {
    // Server lokal Cloudflare Pages, jadi header di dist/_headers ikut berlaku.
    command: `npm run preview -- --port ${port}`,
    env: { WRANGLER_SEND_METRICS: 'false' },
    port,
    reuseExistingServer: true,
  },
});
