import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

/** Только настоящий режим: deploy/access.json кладётся рядом с сайтом, а dev:real отдаёт его по тому же адресу. */
export function accessJson(): Plugin {
  let file: string | null = null;
  let base = '/';
  return {
    name: 'kinoteka:access-json',
    configResolved(config) {
      base = config.base;
      file =
        config.env.VITE_BACKEND === 'real'
          ? resolve(config.root, 'deploy/access.json')
          : null;
    },
    configureServer(server) {
      if (!file) return;
      const path = file;
      server.middlewares.use(`${base}access.json`, (_req, res) => {
        void readFile(path, 'utf8').then((json) => {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(json);
        });
      });
    },
    async generateBundle() {
      if (!file) return;
      this.emitFile({
        type: 'asset',
        fileName: 'access.json',
        source: await readFile(file, 'utf8'),
      });
    },
  };
}

/**
 * Цвет палитры по имени («mauve-950», «accent») там, где переменных CSS ещё или совсем нет:
 * в index.html до загрузки стилей и в манифесте. Берётся оттуда же, откуда все: `@theme` в
 * src/index.css, а чего там нет — палитра Tailwind. Числами цвета палитры нигде не писать.
 */
export function paletteColor(name: string): string {
  const files = [
    resolve(import.meta.dirname, '../src/index.css'),
    createRequire(import.meta.url).resolve('tailwindcss/theme.css'),
  ];
  for (const file of files) {
    const value = new RegExp(`--color-${name}:\\s*([^;]+);`).exec(
      readFileSync(file, 'utf8'),
    )?.[1];
    if (value) return fromPalette(value.trim());
  }
  throw new Error(`No color --color-${name} in the palette`);
}

const fromPalette = (text: string) =>
  text.replace(/var\(--color-([\w-]+)\)/g, (_, name: string) =>
    paletteColor(name),
  );

/** `var(--color-…)` в index.html заменяется значением: лоадер виден раньше стилей. */
export function paletteInHtml(): Plugin {
  return {
    name: 'kinoteka:palette-in-html',
    transformIndexHtml: { order: 'pre', handler: fromPalette },
  };
}

/** Заранее открывает соединения: с CDN постеров, а на настоящем бэкенде — с API TMDB и GitHub. */
export function preconnect(): Plugin {
  let hosts: string[] = [];
  return {
    name: 'kinoteka:preconnect',
    configResolved(config) {
      hosts = [];
      if (config.env.VITE_IMAGES === 'cdn')
        hosts.push('https://image.tmdb.org');
      if (config.env.VITE_BACKEND === 'real') {
        hosts.push('https://api.themoviedb.org', 'https://api.github.com');
      }
    },
    transformIndexHtml(): HtmlTagDescriptor[] {
      return hosts.map((href) => ({
        tag: 'link',
        attrs: { rel: 'preconnect', href, crossorigin: true },
        injectTo: 'head',
      }));
    },
  };
}
