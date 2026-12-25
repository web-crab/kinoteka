import type { SealedBox } from '../shared/crypto/seal';
import { fix } from '../shared/domain/catalog';
import { normalize } from '../shared/domain/filters';
import type { Catalog, Media } from '../shared/domain/types';
import {
  buildFollow,
  type FollowFile,
  type ReleasedFile,
} from '../shared/follow/job';
import { GithubError, type GithubClient } from '../shared/github/client';
import type { OmdbClient, OmdbTitle } from '../shared/omdb/client';
import { readMemory, type MemoryFile } from '../shared/memory/memory';
import { createKv } from '../shared/storage/kv';
import { TmdbError, type TmdbClient } from '../shared/tmdb/client';
import type { WikidataAnswer, WikidataClient } from '../shared/wikidata/client';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbEpisode,
  TmdbPerson,
  TmdbSearchResponse,
} from '../shared/tmdb/types';
import accessFixture from './fixtures/access.json';
import catalogFixture from './fixtures/catalog.json';
import devCatalog from './fixtures/dev/catalog.json';
import devOmdb from './fixtures/dev/omdb.json';
import omdbFixture from './fixtures/omdb.json';
import collection2344 from './fixtures/tmdb/collection-2344.json';
import movie13 from './fixtures/tmdb/movie-13.json';
import movie603 from './fixtures/tmdb/movie-603.json';
import person2975 from './fixtures/tmdb/person-2975.json';
import person6384 from './fixtures/tmdb/person-6384.json';
import person9340 from './fixtures/tmdb/person-9340.json';
import season1 from './fixtures/tmdb/tv-1399-season-1.json';
import season2 from './fixtures/tmdb/tv-1399-season-2.json';
import searchDune from './fixtures/tmdb/search-dune.json';
import searchFixture from './fixtures/tmdb/search.json';
import tv100088 from './fixtures/tmdb/tv-100088.json';
import tv1399 from './fixtures/tmdb/tv-1399.json';
import season1399 from './fixtures/tmdb/tv-1399-season-8.json';
import wikidataFishburne from './fixtures/wikidata/nm0000401.json';
import wikidataMatrix from './fixtures/wikidata/tt0133093.json';
import { DEV_PAST, devDetails, devSeason } from './fakeFollow';
import { fakeMemoryFile } from './fakeMemory';
import { installNetworkGuard } from './guard';
import type { Backend } from './types';

/** Страница фейкового поиска: у TMDB их двадцать, а в фикстурах записей меньше. */
export const SEARCH_PAGE = 5;

export const FAKE_PASSWORD = 'kinoteka-test';
const PREFIX = 'kt-dev.';

export interface FakeBackend extends Backend {
  remote: {
    log(): string[];
    catalog(): Catalog;
    failNext(status: number): void;
    /** Что лежит в imdb.json; null — ежемесячная сборка ещё не запускалась. */
    setMemory(file: MemoryFile | null): void;
  };
}

/** Фейковый репозиторий с данными, как он лежит под kt-dev.remote. */
interface RemoteState {
  catalog: Catalog;
  sha: string;
  log: string[];
  /** Отметка большого каталога: состояние, сохранённое из других данных, заменяется им. */
  seed?: string;
}

const initialState = (catalog: Catalog, seed?: string): RemoteState => ({
  catalog,
  sha: 'fake-1',
  log: [],
  ...(seed ? { seed } : {}),
});

/**
 * Малый — девять записей тестов. Большой — они и ещё 44, чтобы списки dev-сервера занимали
 * экран. Его отметка — размер данных: правка фикстуры видна сразу.
 */
const BIG_CATALOG = {
  items: [...catalogFixture.items, ...devCatalog.items],
  tags: catalogFixture.tags,
};
const BIG_SEED = `big-${JSON.stringify(devCatalog).length}`;

/** Помощник тестов: фейковый репозиторий начинает с этого каталога. */
export function seedFakeRemote(storage: Storage, catalog: Catalog): void {
  createKv(PREFIX, storage).set('remote', initialState(catalog));
}

const DETAILS: Record<string, TmdbDetails> = {
  'movie:13': movie13,
  'movie:603': movie603,
  'tv:100088': tv100088,
  'tv:1399': tv1399,
};

/** Сериал фикстур, который ещё выходит (написан руками, это не ответ TMDB). */
const AIRING = { id: 100088, season: 3, episodes: 7, aired: 4 };

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Его сезон вокруг сегодняшнего дня, по серии в неделю: четвёртая вышла два дня назад, пятая
 * выйдет через пять дней, седьмая — финал.
 */
function airingSeason(now: Date): TmdbEpisode[] {
  return Array.from({ length: AIRING.episodes }, (_, i) => {
    const day = new Date(now);
    day.setDate(day.getDate() + (i - AIRING.aired) * 7 + 5);
    return {
      air_date: isoDay(day),
      season_number: AIRING.season,
      episode_number: i + 1,
      episode_type: i + 1 === AIRING.episodes ? 'finale' : 'standard',
    };
  });
}

/** Невышедший фильм фикстур (выдуманный): кино через три месяца, цифра через пять. */
const UPCOMING = 900001;

function upcomingFilm(now: Date): TmdbDetails {
  const after = (days: number) => {
    const day = new Date(now);
    day.setDate(day.getDate() + days);
    return isoDay(day);
  };
  return {
    id: UPCOMING,
    title: 'Маяк на краю карты',
    original_title: 'The Lighthouse Beyond the Map',
    overview: 'Картограф отправляется искать остров, которого нет на картах.',
    release_date: after(90),
    status: 'Post Production',
    release_dates: {
      results: [
        {
          iso_3166_1: 'US',
          release_dates: [
            { type: 3, release_date: after(90) },
            { type: 4, release_date: after(150) },
          ],
        },
      ],
    },
  };
}

const PEOPLE: Record<number, TmdbPerson> = {
  2975: person2975,
  6384: person6384,
  9340: person9340,
};
const AWARDS: Record<string, WikidataAnswer> = {
  nm0000401: wikidataFishburne,
  tt0133093: wikidataMatrix,
};
const COLLECTIONS: Record<number, TmdbCollection> = {
  2344: collection2344,
};

const githubError = (status: number) =>
  new GithubError(
    status,
    status === 0
      ? 'Нет связи с GitHub'
      : status === 401
        ? 'GitHub не принял токен'
        : `GitHub: ошибка ${status}`,
  );

const notFound = () => new TmdbError(404, 'TMDB: ошибка 404');

/** Короткий отпечаток текста: sha фейкового follow.json. */
const fingerprint = (text: string): string => {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(16);
};

/** Dev-сервер и тесты: данные в localStorage, TMDB и OMDb из фикстур, настоящей сети нет. */
export function createFakeBackend(
  opts: {
    storage?: Storage;
    images?: 'cdn' | 'local';
    /** По умолчанию у dev-сервера большой, у тестов малый. */
    catalog?: 'small' | 'big';
  } = {},
): FakeBackend {
  installNetworkGuard();
  const kv = createKv(PREFIX, opts.storage);
  const images = opts.images ?? import.meta.env.VITE_IMAGES;
  const big =
    (opts.catalog ??
      (import.meta.env.MODE === 'development' ? 'big' : 'small')) === 'big';
  const seed = big ? BIG_SEED : undefined;
  let failNext: number | null = null;
  let memory: MemoryFile | null = fakeMemoryFile(big);
  let memorySha = 1;
  // Прошлая сборка follow.json: по ней задача замечает перенос, «Закрыт» и дождавшихся.
  let followed: FollowFile | null = big ? DEV_PAST : null;
  let released: ReleasedFile | null = null;

  const load = (): RemoteState => {
    const saved = kv.get<Partial<RemoteState> | null>('remote', null);
    return saved && typeof saved.sha === 'string' && saved.seed === seed
      ? {
          catalog: fix(saved.catalog),
          sha: saved.sha,
          log: Array.isArray(saved.log) ? saved.log : [],
          ...(seed ? { seed } : {}),
        }
      : initialState(
          fix(structuredClone(big ? BIG_CATALOG : catalogFixture)),
          seed,
        );
  };
  const maybeFail = () => {
    if (failNext === null) return;
    const status = failNext;
    failNext = null;
    throw githubError(status);
  };

  const github: GithubClient = {
    async pull() {
      maybeFail();
      const { catalog, sha } = load();
      return { catalog, sha };
    },
    async imdb(known) {
      if (!memory) return null;
      const sha = `fake-imdb-${memorySha}`;
      return { sha, text: sha === known ? null : JSON.stringify(memory) };
    },
    // Задачи здесь нет: файл собирается на каждый запрос из того, что в каталоге сейчас.
    async follow(known) {
      // e2e кладёт сюда миллисекунды: на настоящем сайте файл приходит позже, чем построена
      // страница, а здесь без задержки — раньше.
      const late = kv.get<number>('followDelay', 0);
      if (late) await new Promise((done) => setTimeout(done, late));
      const remembered = memory && readMemory(memory);
      const built = await buildFollow({
        catalog: load().catalog,
        inMemory: remembered
          ? (item) => remembered.title(item) !== null
          : () => true,
        prev: followed,
        released,
        today: isoDay(new Date()),
        ask: (item) => jobDetails(item.media, item.tmdb),
      });
      followed = built.file;
      released = built.released;
      const text = JSON.stringify(built.file);
      const sha = `fake-follow-${fingerprint(text)}`;
      return { sha, text: sha === known ? null : text };
    },
    async push(c, sha, message) {
      maybeFail();
      const state = load();
      if (sha !== state.sha) throw githubError(409);
      const next = `fake-${Number(state.sha.slice(5)) + 1}`;
      kv.set('remote', {
        catalog: structuredClone(c),
        sha: next,
        log: [...state.log, message],
        ...(seed ? { seed } : {}),
      });
      return { sha: next };
    },
  };

  const tmdb: TmdbClient = {
    async search(query, { page = 1, year } = {}) {
      const q = normalize(query.trim());
      const all: TmdbSearchResponse['results'] = structuredClone([
        ...searchFixture.results,
        ...searchDune.results,
      ]);
      const found = all.filter(
        (r) =>
          [r.title, r.name, r.original_title, r.original_name].some((t) =>
            normalize(t).includes(q),
          ) &&
          // С годом — только фильмы и сериалы того года, без людей.
          (!year ||
            (r.release_date ?? r.first_air_date ?? '').startsWith(`${year}`)),
      );
      return {
        page,
        total_pages: Math.max(1, Math.ceil(found.length / SEARCH_PAGE)),
        results: found.slice((page - 1) * SEARCH_PAGE, page * SEARCH_PAGE),
      };
    },
    async details(media: Media, id: number) {
      if (media === 'movie' && id === UPCOMING) return upcomingFilm(new Date());
      const dev = big
        ? devDetails(`${media}:${id}`, isoDay(new Date()))
        : undefined;
      if (dev) return dev;
      const found = DETAILS[`${media}:${id}`];
      if (!found) throw notFound();
      if (media !== 'tv' || id !== AIRING.id) return structuredClone(found);
      const season = airingSeason(new Date());
      return {
        ...structuredClone(found),
        last_episode_to_air: season[AIRING.aired - 1],
        next_episode_to_air: season[AIRING.aired],
      };
    },
    async season(id, n) {
      if (id === 1399 && n === 8) return structuredClone(season1399);
      const dev = big ? devSeason(id, n, isoDay(new Date())) : undefined;
      if (dev) return dev;
      if (id !== AIRING.id || n !== AIRING.season) throw notFound();
      return { episodes: airingSeason(new Date()) };
    },
    async seasonWindow(id, n) {
      const found = id === 1399 ? { 1: season1, 2: season2 }[n] : undefined;
      if (!found) throw notFound();
      return found;
    },
    async person(id) {
      const found = PEOPLE[id];
      if (!found) throw notFound();
      return structuredClone(found);
    },
    async collection(id) {
      const found = COLLECTIONS[id];
      if (!found) throw notFound();
      return structuredClone(found);
    },
  };
  // Задача follow.json — не сайт: тесты, следящие за тем, что сайт спрашивает у TMDB, её
  // запросов не видят.
  const jobDetails = tmdb.details;

  const omdbTitles = (
    big ? { ...omdbFixture, ...devOmdb } : omdbFixture
  ) as Record<string, OmdbTitle>;
  const omdb: OmdbClient = {
    async title(imdbId) {
      const found = omdbTitles[imdbId];
      return found
        ? structuredClone(found)
        : { Response: 'False', Error: 'Incorrect IMDb ID.' };
    },
  };

  const wikidata: WikidataClient = {
    async awards(imdbId) {
      return structuredClone(AWARDS[imdbId] ?? { results: { bindings: [] } });
    },
  };

  return {
    mode: 'fake',
    kvPrefix: PREFIX,
    testPassword: FAKE_PASSWORD,
    github: (cfg) => (cfg.gh ? github : null),
    tmdb: (cfg) => (cfg.tmdb ? tmdb : null),
    omdb: (cfg) => (cfg.omdb ? omdb : null),
    wikidata: () => wikidata,
    accessBox: async () => accessFixture as SealedBox,
    imageUrl: (path, size) =>
      images === 'local'
        ? `${import.meta.env.BASE_URL}placeholder-poster.svg`
        : `https://image.tmdb.org/t/p/${size}${path}`,
    remote: {
      log: () => load().log,
      catalog: () => load().catalog,
      failNext(status) {
        failNext = status;
      },
      setMemory(file) {
        memory = file;
        memorySha++;
      },
    },
  };
}
