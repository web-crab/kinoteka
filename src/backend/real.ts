import type { SealedBox } from '../shared/crypto/seal';
import { DEFAULT_REPO } from '../shared/domain/labels';
import { createGithubClient } from '../shared/github/client';
import { createOmdbClient } from '../shared/omdb/client';
import { createTmdbClient } from '../shared/tmdb/client';
import { createWikidataClient } from '../shared/wikidata/client';
import type { Backend } from './types';

const isSealedBox = (v: unknown): v is SealedBox => {
  const box = v as Partial<SealedBox> | null;
  return (
    typeof box === 'object' &&
    box !== null &&
    box.v === 1 &&
    box.kdf === 'PBKDF2-SHA256-600000' &&
    typeof box.salt === 'string' &&
    typeof box.iv === 'string' &&
    typeof box.ct === 'string'
  );
};

/** The live site: GitHub, TMDB, OMDb and access.json beside the page. */
export function createRealBackend(
  opts: { fetch?: typeof fetch; base?: string } = {},
): Backend {
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const base = opts.base ?? import.meta.env.BASE_URL;
  const wikidata = createWikidataClient({ fetch: opts.fetch });
  return {
    mode: 'real',
    kvPrefix: 'kt.',
    github: (cfg) =>
      cfg.gh
        ? createGithubClient({
            token: cfg.gh,
            repo: cfg.repo || DEFAULT_REPO,
            fetch: opts.fetch,
          })
        : null,
    tmdb: (cfg) =>
      cfg.tmdb ? createTmdbClient({ key: cfg.tmdb, fetch: opts.fetch }) : null,
    omdb: (cfg) =>
      cfg.omdb ? createOmdbClient({ key: cfg.omdb, fetch: opts.fetch }) : null,
    wikidata: () => wikidata,
    async accessBox() {
      try {
        const r = await send(`${base}access.json?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!r.ok) return null;
        const box: unknown = await r.json();
        return isSealedBox(box) ? box : null;
      } catch {
        return null;
      }
    },
    imageUrl: (path, size) => `https://image.tmdb.org/t/p/${size}${path}`,
  };
}
