import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import {
  accessJson,
  paletteColor,
  paletteInHtml,
  preconnect,
} from './vite-plugins/index.ts';
import { devData } from './vite-plugins/devData.ts';

const DAY = 24 * 60 * 60;

export default defineConfig({
  base: '/kinoteka/',
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    paletteInHtml(),
    accessJson(),
    devData(),
    preconnect(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      // Иконки нужны один раз, при установке: в офлайн-кэш они не идут.
      includeManifestIcons: false,
      manifest: {
        name: 'Кинотека',
        short_name: 'Кинотека',
        lang: 'ru',
        start_url: '/kinoteka/',
        scope: '/kinoteka/',
        display: 'standalone',
        background_color: paletteColor('mauve-950'),
        theme_color: paletteColor('mauve-950'),
        icons: [
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-180.png', sizes: '180x180', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: [
          '**/access.json',
          '**/icon-*.png',
          '**/*-{latin-ext,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2',
        ],
        navigateFallback: 'index.html',
        // Новая версия вступает сразу, даже во вкладке, которую только перезагружают.
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/image\.tmdb\.org\/t\/p\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tmdb-images',
              expiration: {
                maxEntries: 800,
                maxAgeSeconds: 60 * DAY,
                // Место на устройстве кончилось — кэш картинок освобождает его.
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    fs: {
      // Умолчания Vite и deploy/: dev-сервер никогда не отдаёт настоящий файл входа.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/deploy/**'],
    },
  },
  test: {
    // Vitest отдаёт с «/»; тесты видят настоящий базовый путь сайта.
    env: { BASE_URL: '/kinoteka/' },
    setupFiles: ['src/test/setup.ts'],
    // Рядом с прогонами других сессий тест идёт в несколько раз дольше, чем один.
    testTimeout: 20_000,
    projects: [
      // Логике страница не нужна: jsdom на каждый файл занимал 40 % прогона. Тест .ts,
      // которому она нужна, говорит об этом первой строкой: // @vitest-environment jsdom
      {
        extends: true,
        test: {
          name: 'logic',
          environment: 'node',
          include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
        },
      },
      {
        extends: true,
        test: {
          name: 'screens',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
        },
      },
    ],
  },
});
