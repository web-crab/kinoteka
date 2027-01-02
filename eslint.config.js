import js from '@eslint/js';
import query from '@tanstack/eslint-plugin-query';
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
    // Там рабочие копии других сессий, у каждой свой tsconfig.
    '.claude',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      query.configs['flat/recommended'],
      reactRefresh.configs.vite,
      prettier,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    rules: {
      // React Compiler молча пропускает компонент, синтаксиса которого не знает.
      'react-hooks/todo': 'error',
      // Клиенты и диски устройства — не данные: ответ от них не меняется.
      '@tanstack/query/exhaustive-deps': [
        'error',
        {
          allowlist: {
            types: [
              'TmdbClient',
              'GithubClient',
              'KinopoiskClient',
              'FileDisk',
              'ReviewsDisk',
            ],
          },
        },
      ],
    },
  },
  {
    // Сборка памяти IMDb работает в Node, а не в браузере.
    files: ['scripts/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Экраны берут данные через хуки (`useCards`, `useTitle`…), а не из источника.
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
