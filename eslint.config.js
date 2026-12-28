import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/', 'dist-live/', 'supabase/functions/', '.astro/', '.wrangler/', 'reference/', 'test-results/', 'playwright-report/']),

  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    // Boleh: const { content, ...card } = article, untuk membuang satu bagian.
    rules: { '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }] },
  },
  {
    files: ['src/**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
  },
  ...astro.configs.recommended,

  { files: ['src/**'], languageOptions: { globals: globals.browser } },
  { files: ['*.{js,ts}', 'tests/**'], languageOptions: { globals: globals.node } },

  // Semua data lewat satu pintu (src/data) supaya bisa diganti Supabase nanti.
  {
    files: ['src/**/*.{ts,tsx,astro}'],
    ignores: ['src/data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/data/*'], message: 'Impor data dari src/data saja.' },
            { group: ['idb'], message: 'Penyimpanan hanya boleh diakses dari src/data.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'indexedDB', message: 'Penyimpanan hanya boleh diakses dari src/data.' },
      ],
    },
  },
]);
