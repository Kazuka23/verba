import { defineConfig } from '@playwright/test';

const site = 4397;
const api = 4398;

/** Situs dengan sumber data Supabase, dihubungkan ke server tiruan di tests/live. */
export default defineConfig({
  testDir: 'tests/live',
  // Server tiruannya satu untuk semua test.
  workers: 1,
  use: {
    baseURL: `http://localhost:${site}`,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  },
  webServer: [
    { command: 'node tests/live/server.ts', env: { PORT: String(api) }, port: api },
    {
      command: `npx astro build --outDir dist-live && npx wrangler pages dev dist-live --port ${site}`,
      env: { PUBLIC_SUPABASE_URL: `http://localhost:${api}`, WRANGLER_SEND_METRICS: 'false' },
      port: site,
      timeout: 120_000,
    },
  ],
});
