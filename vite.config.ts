import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/kinoteka/',
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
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
