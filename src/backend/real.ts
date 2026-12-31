import type { SealedBox } from '../shared/crypto/seal';
import { DEFAULT_REPO } from '../shared/domain/labels';
import { createGithubClient } from '../shared/github/client';
import { createKinopoiskClient } from '../shared/kinopoisk/client';
import { createTmdbClient } from '../shared/tmdb/client';
import type { Backend } from './types';

/** Сколько ждать файл входа: он меньше килобайта. */
const ANSWER_MS = 10_000;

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

/** Настоящий сайт: GitHub, TMDB, Кинопоиск и access.json рядом со страницей. */
export function createRealBackend(
  opts: { fetch?: typeof fetch; base?: string } = {},
): Backend {
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const base = opts.base ?? import.meta.env.BASE_URL;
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
    kinopoisk: (key) =>
      key ? createKinopoiskClient({ key, fetch: opts.fetch }) : null,
    async accessBox() {
      const r = await send(`${base}access.json?t=${Date.now()}`, {
        cache: 'no-store',
        // Зависшая сеть — тоже сбой: без срока логотип ждал бы её минутами.
        signal: AbortSignal.timeout(ANSWER_MS),
      });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`access.json: ошибка ${r.status}`);
      // Вместо файла страница — файла нет.
      const box: unknown = await r.json().catch(() => null);
      return isSealedBox(box) ? box : null;
    },
    imageUrl: (path, size) => `https://image.tmdb.org/t/p/${size}${path}`,
  };
}
