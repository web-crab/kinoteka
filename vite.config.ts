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
      manifest: {
        name: 'Кинотека',
        short_name: 'Кинотека',
        lang: 'ru',
        start_url: '/kinoteka/',
        scope: '/kinoteka/',
        display: 'standalone',
        background_color: '#030712',
        theme_color: '#030712',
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
          // App icons are fetched once, on install: keep them out of the offline cache.
          '**/icon-*.png',
          '**/*-{latin-ext,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2',
        ],
        navigateFallback: 'index.html',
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
  server: {
    fs: {
      // Vite's defaults plus deploy/: the dev server never serves the real login file.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', 'deploy/**'],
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
