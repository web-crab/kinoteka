import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { accessJson, preconnect } from './vite-plugins/index.ts';

const DAY = 24 * 60 * 60;

export default defineConfig({
  base: '/kinoteka/',
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    accessJson(),
    preconnect(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      // Icons are fetched once, on install: they stay out of the offline cache.
      includeManifestIcons: false,
      manifest: {
        name: 'Кинотека',
        short_name: 'Кинотека',
        lang: 'ru',
        start_url: '/kinoteka/',
        scope: '/kinoteka/',
        display: 'standalone',
        background_color: '#0c090c',
        theme_color: '#0c090c',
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
        // A new version takes over at once, even in a tab that is only ever reloaded.
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/image\.tmdb\.org\/t\/p\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tmdb-images',
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * DAY },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // All the first screen needs is one file: compressed together it is ~4 KB smaller
        // than in the pieces shared with the lazy code. The rest stays lazy.
        codeSplitting: {
          groups: [{ name: 'start', tags: ['$initial'] }],
        },
      },
    },
  },
  server: {
    fs: {
      // Vite's defaults plus deploy/: the dev server never serves the real login file.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/deploy/**'],
    },
  },
  test: {
    // Vitest serves at '/'; tests see the site's real base path.
    env: { BASE_URL: '/kinoteka/' },
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
