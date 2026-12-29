// Снимок настоящих данных для dev-сервера: каталог и память IMDb из репозитория с данными,
// ответы TMDB о каждом фильме каталога и топов, их сезонах, коллекциях и людях. Всё только
// читается; ложится в папку kinoteka-dev-data рядом с основной копией, не в репозиторий.
//
//   npm run dev:data
//
// Ключи — из deploy/access.json, их открывает пароль сайта; он спрашивается здесь и нигде не
// остаётся. Прерванный запуск можно повторить: ответы моложе недели не спрашиваются.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  answerFile,
  devDataDir,
  trendingPath,
  type Stubs,
} from '../vite-plugins/devData';
import { unseal, type SealedBox } from '../src/shared/crypto/seal';
import { DEFAULT_REPO } from '../src/shared/domain/labels';
import type { Media } from '../src/shared/domain/types';
import { createGithubClient } from '../src/shared/github/client';
import { KINDS } from '../src/shared/memory/build';
import type { MemoryFile } from '../src/shared/memory/memory';
import { createTmdbClient, TmdbError } from '../src/shared/tmdb/client';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbListItem,
  TmdbPerson,
  TmdbSearchResponse,
  TmdbSeason,
} from '../src/shared/tmdb/types';
import { mapSeasonWindow, mapTitleWindow } from '../src/shared/tmdb/window';

const WEEK = 7 * 24 * 60 * 60 * 1000;
/** Полных ответов о людях; об остальных — имя, фото и фильмы снимка. */
const PEOPLE = 5000;
/** Запросов сразу: TMDB позволяет около сорока в секунду. */
const AT_ONCE = 16;

function askPassword(): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('Пароль вводится в терминале');
  stdin.setRawMode(true);
  stdout.write('Пароль сайта (не виден): ');
  stdin.setEncoding('utf8');
  stdin.resume();
  return new Promise((done) => {
    let typed = '';
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\u0003') process.exit(130);
        if (ch === '\r' || ch === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          done(typed);
          return;
        }
        if (ch === '\u007f') typed = [...typed].slice(0, -1).join('');
        else typed += ch;
      }
    };
    stdin.on('data', onData);
  });
}

const root = resolve('.');
const dir = devDataDir(root);
mkdirSync(join(dir, 'tmdb'), { recursive: true });

const box = JSON.parse(
  readFileSync(join(root, 'deploy/access.json'), 'utf8'),
) as SealedBox;
let keys: { tmdb: string; gh: string; repo?: string } | undefined;
while (!keys) {
  const password = await askPassword();
  keys = await unseal<NonNullable<typeof keys>>(password, box).catch(() => {
    console.log('Неверный пароль');
    return undefined;
  });
}

const github = createGithubClient({
  token: keys.gh,
  repo: keys.repo || DEFAULT_REPO,
});
const tmdb = createTmdbClient({ key: keys.tmdb });

const { catalog } = (await github.pull())!;
const memoryText = (await github.imdb())?.text;
if (!memoryText) throw new Error('В репозитории с данными нет imdb.json');
const memory = JSON.parse(memoryText) as MemoryFile;
console.log(`Каталог: ${catalog.items.length} записей. Папка: ${dir}`);

const stubs: Stubs = { titles: {}, people: {} };

/** Поля, которых сайт не читает. */
const JUNK = new Set([
  'vote_average',
  'vote_count',
  'adult',
  'video',
  'credit_id',
  'guest_stars',
  'still_path',
]);

/** Ответ из снимка, если он свежий, иначе от TMDB; null — TMDB такого не знает. */
async function take<T>(path: string, ask: () => Promise<T>): Promise<T | null> {
  const file = join(dir, 'tmdb', answerFile(path));
  const age =
    Date.now() - (statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0);
  if (age < WEEK) {
    return JSON.parse(gunzipSync(readFileSync(file)).toString()) as T;
  }
  for (let attempt = 1; ; attempt++) {
    try {
      const text = JSON.stringify(await ask(), (k, v: unknown) =>
        JUNK.has(k) ? undefined : v,
      );
      writeFileSync(file, gzipSync(text));
      return JSON.parse(text) as T;
    } catch (e) {
      const status = e instanceof TmdbError ? e.status : -1;
      if (status === 404) return null;
      // 0 — нет связи, 429 — слишком часто, 5xx — сбой у TMDB.
      const passing = status === 0 || status === 429 || status >= 500;
      if (!passing || attempt === 5) throw e;
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
}

async function each<T>(
  name: string,
  list: readonly T[],
  work: (x: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < list.length) {
        await work(list[next++]!);
        if (++done % 100 === 0 || done === list.length) {
          process.stdout.write(`\r${name}: ${done} из ${list.length}`);
        }
      }
    }),
  );
  process.stdout.write('\n');
}

function keepTitle(raw: TmdbListItem, media: Media): void {
  if (!raw.poster_path) return;
  const t = raw as TmdbDetails & { popularity?: number };
  stubs.titles[`${media}/${t.id}`] ??= {
    id: t.id,
    title: t.title,
    name: t.name,
    original_title: t.original_title,
    original_name: t.original_name,
    release_date: t.release_date,
    first_air_date: t.first_air_date,
    poster_path: t.poster_path,
    genre_ids: t.genre_ids ?? t.genres?.map((g) => g.id),
    overview: t.overview,
    backdrop_path: t.backdrop_path,
    popularity: t.popularity,
  } as TmdbListItem;
}
const mediaOf = (t: TmdbListItem, media: Media): Media =>
  t.media_type === 'tv' || t.media_type === 'movie' ? t.media_type : media;

// Свои фильмы первыми: их людей в снимок берём прежде людей топов.
const own = new Set(catalog.items.map((i) => `${i.media}/${i.tmdb}`));
const titles = [
  ...new Set([
    ...own,
    ...KINDS.flatMap((kind) =>
      memory.tops[kind].map(
        (t) =>
          `${kind === 'series' || kind === 'animseries' ? 'tv' : 'movie'}/${t.tmdb}`,
      ),
    ),
  ]),
].filter((t) => !t.endsWith('/0'));

/** Сколько раз человек стоит в окнах; свои фильмы весомее. */
const wanted = new Map<number, number>();
const collections = new Set<number>();
const seasons: [title: string, season: number][] = [];
let full = 0;

await each('Фильмы и сериалы', titles, async (title) => {
  const [media, id] = title.split('/') as [Media, string];
  const raw = await take<TmdbDetails>(`/${title}`, () =>
    tmdb.details(media, Number(id)),
  );
  if (!raw) return;
  full++;
  keepTitle(raw, media);
  for (const t of raw.recommendations?.results ?? []) {
    keepTitle(t, mediaOf(t, media));
  }
  const people = [
    ...(raw.credits?.cast ?? []).map((p) => ({ ...p, job: '' })),
    ...(raw.credits?.crew ?? []).map((p) => ({ ...p, character: '' })),
    ...(raw.created_by ?? []).map((p) => ({ ...p, character: '', job: '' })),
  ];
  for (const p of people) {
    const known = (stubs.people[p.id] ??= {
      id: p.id,
      name: p.name,
      profile_path: p.profile_path,
      gender: p.gender,
      credits: [],
    });
    known.credits.push([title, p.character ?? '', p.job ?? '']);
  }
  const window = mapTitleWindow(raw, media);
  for (const p of [...window.crew, ...window.cast]) {
    wanted.set(p.id, (wanted.get(p.id) ?? 0) + (own.has(title) ? 10 : 1));
  }
  if (raw.belongs_to_collection) collections.add(raw.belongs_to_collection.id);
  for (const s of raw.seasons ?? []) {
    if (s.season_number > 0) seasons.push([title, s.season_number]);
  }
});

for (const [media, page] of [
  ['movie', 1],
  ['movie', 2],
  ['movie', 3],
  ['tv', 1],
] as const) {
  const raw = await take<TmdbSearchResponse>(trendingPath(media, page), () =>
    tmdb.trending(media, page),
  );
  for (const t of raw?.results ?? []) keepTitle(t, media);
}

await each('Коллекции', [...collections], async (id) => {
  const raw = await take<TmdbCollection>(`/collection/${id}`, () =>
    tmdb.collection(id),
  );
  for (const t of raw?.parts ?? []) keepTitle(t, 'movie');
});

await each('Сезоны', seasons, async ([title, n]) => {
  const raw = await take<TmdbSeason>(`/${title}/season/${n}`, () =>
    tmdb.seasonWindow(Number(title.split('/')[1]), n),
  );
  if (!raw) return;
  for (const p of mapSeasonWindow(raw).writers) {
    wanted.set(p.id, (wanted.get(p.id) ?? 0) + (own.has(title) ? 10 : 1));
  }
});

const people = [...wanted]
  .sort((a, b) => b[1] - a[1])
  .slice(0, PEOPLE)
  .map(([id]) => id);
await each('Люди', people, async (id) => {
  const raw = await take<TmdbPerson & { popularity?: number }>(
    `/person/${id}`,
    () => tmdb.person(id),
  );
  if (!raw) return;
  stubs.people[id] = {
    id,
    name: raw.name,
    profile_path: raw.profile_path,
    gender: raw.gender,
    known_for_department: raw.known_for_department,
    popularity: raw.popularity,
    credits: [],
  };
  const { cast = [], crew = [] } = raw.combined_credits ?? {};
  for (const t of [...cast, ...crew]) keepTitle(t, mediaOf(t, 'movie'));
});

writeFileSync(join(dir, 'stubs.json.gz'), gzipSync(JSON.stringify(stubs)));
writeFileSync(join(dir, 'imdb.json'), memoryText);
// Последним: по нему dev-сервер видит, что снимок собран.
writeFileSync(
  join(dir, 'catalog.json'),
  JSON.stringify({
    date: new Date().toISOString(),
    // Рецензии у dev-сервера выдуманные: ключ Кинопоиска ему незачем.
    catalog: { ...catalog, kinopoisk: undefined },
  }),
);
console.log(
  `Готово: полностью ${full} фильмов и сериалов и ${people.length} человек, коротко — ещё ${Object.keys(stubs.titles).length - full} фильмов. Обновите страницу dev-сервера.`,
);
