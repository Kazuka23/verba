import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { PUBLIC_VERBA_DATA: 'demo' },
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
