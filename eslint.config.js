import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores([
    'dist',
    'dist-e2e',
    'dist-tv',
    'playwright-report',
    'test-results',
    '.superpowers',
    // Other sessions' working copies live there: each has a tsconfig of its own.
    '.claude',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      prettier,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
  },
  {
    // The memory's build script runs in Node, not in the browser.
    files: ['scripts/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Screens ask the data hooks (`useCards`, `useTitleWindow`, …), never a source.
    files: ['src/features/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/shared/sources', '**/shared/*/client'],
              message: 'Данные — через хуки из shared, не из источника.',
            },
          ],
        },
      ],
    },
  },
]);
