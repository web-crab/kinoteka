import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import type { Media } from '../src/shared/domain/types.ts';
import type {
  TmdbCredit,
  TmdbDetails,
  TmdbListItem,
  TmdbPerson,
  TmdbPersonRef,
} from '../src/shared/tmdb/types.ts';

// Снимок настоящих данных для dev-сервера: каталог, память IMDb и ответы TMDB. Собирает его
// `npm run dev:data` (scripts/dev-data.ts). Каталог личный, а данные IMDb публиковать нельзя,
// поэтому снимок лежит вне репозитория: папка kinoteka-dev-data рядом с основной копией,
// одна на все рабочие копии.

export function devDataDir(root: string): string {
  const git = execFileSync(
    'git',
    ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    { cwd: root, encoding: 'utf8' },
  ).trim();
  return join(dirname(dirname(git)), 'kinoteka-dev-data');
}

/** «/tv/1399/season/2» → «tv-1399-season-2.json.gz». */
export const answerFile = (path: string) =>
  `${path.slice(1).replaceAll('/', '-')}.json.gz`;

/** Где в снимке страница трендов недели: в адресе TMDB её номер — параметр. */
export const trendingPath = (media: string, page: number) =>
  `/trending/${media}/week${page > 1 ? `/${page}` : ''}`;

/** Что известно о фильме или человеке, чьего полного ответа в снимке нет. */
export interface Stubs {
  /** «movie/603» → запись, какой она стоит в списках TMDB. */
  titles: Record<string, TmdbListItem & { popularity?: number }>;
  people: Record<
    string,
    TmdbPersonRef & {
      known_for_department?: string;
      popularity?: number;
      /** Фильмы снимка, где он есть: «movie/603», роль, работа. */
      credits: [title: string, character: string, job: string][];
    }
  >;
}

const PAGE = 20;

/** Страница списка, как её отдаёт TMDB. */
function pageOf<T>(all: readonly T[], params: URLSearchParams) {
  const page = Number(params.get('page') ?? 1);
  return {
    page,
    total_pages: Math.max(1, Math.ceil(all.length / PAGE)),
    results: all.slice((page - 1) * PAGE, page * PAGE),
  };
}

const readJson = (file: string): unknown =>
  JSON.parse(gunzipSync(readFileSync(file)).toString());

const plain = (s: string | undefined) =>
  (s ?? '').toLowerCase().replaceAll('ё', 'е');

function search(stubs: Stubs, path: string, params: URLSearchParams) {
  const q = plain(params.get('query')?.trim());
  const year = params.get('year') ?? params.get('first_air_date_year') ?? '';
  const only = path === '/search/multi' ? '' : path.slice('/search/'.length);
  const titles = Object.entries(stubs.titles).flatMap(([key, t]) => {
    const media = key.split('/')[0]!;
    if (only && media !== only) return [];
    if (!(t.release_date || t.first_air_date || '').startsWith(year)) return [];
    return [t.title, t.name, t.original_title, t.original_name].some((s) =>
      plain(s).includes(q),
    )
      ? [{ ...t, media_type: media }]
      : [];
  });
  const people = only
    ? []
    : Object.values(stubs.people)
        .filter((p) => plain(p.name).includes(q))
        .map((p) => ({ ...p, credits: undefined, media_type: 'person' }));
  const found = [...titles, ...people].sort(
    (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0),
  );
  return pageOf(found, params);
}

/** Снимок собран раньше, чем в нём появились тренды недели: вместо них — популярное снимка. */
const popular = (stubs: Stubs, media: string) =>
  Object.entries(stubs.titles)
    .filter(([key]) => key.startsWith(`${media}/`))
    .map(([, t]) => ({ ...t, media_type: media }))
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));

/**
 * Страница похожего просит не дальше пятой страницы, а в снимке только первая: дальше идут
 * советы её записей.
 */
const SIMILAR = 100;

/** Всё похожее; `read` — полный ответ снимка о записи, null — его нет. */
function similar(path: string, read: (path: string) => TmdbDetails | null) {
  const [, media, id] = path.split('/');
  const found = new Map<number, TmdbListItem>();
  const queue = [Number(id)];
  for (const next of queue) {
    if (found.size >= SIMILAR) break;
    const answer = read(`/${media}/${next}`);
    for (const t of answer?.recommendations?.results ?? []) {
      if (t.id === Number(id) || found.has(t.id)) continue;
      found.set(t.id, t);
      queue.push(t.id);
    }
  }
  return [...found.values()].slice(0, SIMILAR);
}

function fromStubs(
  stubs: Stubs,
  path: string,
): TmdbDetails | TmdbPerson | null {
  const [, kind, id = ''] = path.split('/');
  if (path.split('/').length !== 3) return null;
  if (kind !== 'person') return stubs.titles[`${kind}/${id}`] ?? null;
  const person = stubs.people[id];
  if (!person) return null;
  const { credits, ...rest } = person;
  const cast: TmdbCredit[] = [];
  const crew: TmdbCredit[] = [];
  for (const [title, character, job] of credits) {
    const t = stubs.titles[title];
    if (!t) continue;
    const media_type = title.split('/')[0] as Media;
    if (job) crew.push({ ...t, media_type, job });
    else cast.push({ ...t, media_type, character });
  }
  return { ...rest, combined_credits: { cast, crew } };
}

/**
 * Ответы снимка по адресам `/catalog.json`, `/imdb.json` и `/tmdb/…`; null — такого в нём нет.
 * Их отдаёт dev-сервер, а счётчикам `/refactor` (scripts/refactor/measure.mjs) — сам скрипт.
 */
export function devAnswers(dir: string) {
  let stubs: Stubs | undefined;
  const readStubs = () =>
    (stubs ??= readJson(join(dir, 'stubs.json.gz')) as Stubs);
  // Собрать похожее — десятки файлов, а просят его страницами, по четыре сразу.
  const similars = new Map<string, TmdbListItem[]>();

  return async (url: URL): Promise<string | Buffer | null> => {
    const path = url.pathname;
    if (path === '/catalog.json' || path === '/imdb.json') {
      return readFile(join(dir, path.slice(1)));
    }
    if (!path.startsWith('/tmdb/')) return null;
    const asked = path.slice('/tmdb'.length);
    if (/^\/search\/(multi|movie|tv)$/.test(asked)) {
      return JSON.stringify(search(readStubs(), asked, url.searchParams));
    }
    if (/^\/(movie|tv)\/\d+\/recommendations$/.test(asked)) {
      const read = (title: string) => {
        const file = join(dir, 'tmdb', answerFile(title));
        return existsSync(file) ? (readJson(file) as TmdbDetails) : null;
      };
      const all = similars.get(asked) ?? similar(asked, read);
      similars.set(asked, all);
      return JSON.stringify(pageOf(all, url.searchParams));
    }
    const trending = /^\/trending\/(movie|tv)\/week$/.exec(asked);
    if (trending) {
      const media = trending[1]!;
      const page = Number(url.searchParams.get('page') ?? 1);
      const file = join(dir, 'tmdb', answerFile(trendingPath(media, page)));
      if (existsSync(file)) return gunzipSync(await readFile(file));
      return JSON.stringify(
        pageOf(popular(readStubs(), media), url.searchParams),
      );
    }
    if (!/^\/(movie|tv|person|collection)\/\d+(\/season\/\d+)?$/.test(asked))
      return null;
    const file = join(dir, 'tmdb', answerFile(asked));
    if (existsSync(file)) return gunzipSync(await readFile(file));
    const stub = fromStubs(readStubs(), asked);
    return stub && JSON.stringify(stub);
  };
}

/**
 * Только dev-сервер на тестовом бэкенде: `dev-data/catalog.json`, `dev-data/imdb.json` и
 * `dev-data/tmdb/…` с адресами TMDB. Снимка нет — 404, бэкенд берёт фикстуры.
 */
export function devData(): Plugin {
  return {
    name: 'kinoteka:dev-data',
    apply: 'serve',
    configureServer(server) {
      const { config } = server;
      if (config.mode !== 'development' || config.env.VITE_BACKEND !== 'fake')
        return;
      const dir = devDataDir(config.root);
      if (!existsSync(join(dir, 'catalog.json'))) {
        config.logger.warn(
          'Снимка настоящих данных нет, работают фикстуры. Собрать: npm run dev:data',
        );
      }
      const answer = devAnswers(dir);
      server.middlewares.use(`${config.base}dev-data`, (req, res) => {
        void answer(new URL(req.url ?? '/', 'http://dev'))
          .catch(() => null)
          .then((body) => {
            res.statusCode = body ? 200 : 404;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            res.end(body ?? '{}');
          });
      });
    },
  };
}
