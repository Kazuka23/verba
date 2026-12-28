import { defineConfig } from '@playwright/test';

const port = 4399;

/** Test berjalan pada hasil build, jadi jalankan `npm run build` lebih dulu. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  },
  webServer: {
    // --ignore-lock: tetap jalan walau `npm run preview` sedang terbuka di jendela lain.
    command: `npm run preview -- --port ${port} --ignore-lock`,
    port,
    reuseExistingServer: true,
  },
});
