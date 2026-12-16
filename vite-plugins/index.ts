import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

/** Real builds only: deploy/access.json goes next to the site. */
export function accessJson(): Plugin {
  let file: string | null = null;
  return {
    name: 'kinoteka:access-json',
    apply: 'build',
    configResolved(config) {
      file =
        config.env.VITE_BACKEND === 'real'
          ? resolve(config.root, 'deploy/access.json')
          : null;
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

/** Opens connections early: the poster CDN and, on the real backend, the TMDB API. */
export function preconnect(): Plugin {
  let hosts: string[] = [];
  return {
    name: 'kinoteka:preconnect',
    configResolved(config) {
      hosts = [];
      if (config.env.VITE_IMAGES === 'cdn')
        hosts.push('https://image.tmdb.org');
      if (config.env.VITE_BACKEND === 'real') {
        hosts.push('https://api.themoviedb.org');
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
