import type { SealedBox } from '../shared/crypto/seal';
import { fix } from '../shared/domain/catalog';
import { chance } from '../shared/domain/dice';
import { normalize } from '../shared/domain/filters';
import type { Catalog, Media } from '../shared/domain/types';
import {
  buildFollow,
  type FollowFile,
  type ReleasedFile,
} from '../shared/follow/job';
import { addDays } from '../shared/follow/news';
import { GithubError, type GithubClient } from '../shared/github/client';
import type { KinopoiskClient } from '../shared/kinopoisk/client';
import { readMemory, type MemoryFile } from '../shared/memory/memory';
import { createKv } from '../shared/storage/kv';
import { TmdbError, type TmdbClient } from '../shared/tmdb/client';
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
import reviewsFixture from './fixtures/kinopoisk/reviews.json';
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
import trendingMovie from './fixtures/tmdb/trending-movie.json';
import trendingMovie2 from './fixtures/tmdb/trending-movie-2.json';
import trendingTv from './fixtures/tmdb/trending-tv.json';
import tv100088 from './fixtures/tmdb/tv-100088.json';
import tv1399 from './fixtures/tmdb/tv-1399.json';
import season1399 from './fixtures/tmdb/tv-1399-season-8.json';
import { DEV_PAST, devDetails, devSeason } from './fakeFollow';
import { fakeMemoryFile } from './fakeMemory';
import { installNetworkGuard } from './guard';
import type { Snapshot } from './snapshot';
import type { Backend } from './types';

/** Страница фейкового поиска: у TMDB их по двадцать, в фикстурах столько не найдётся. */
export const SEARCH_PAGE = 5;

/** Страница фейковых рецензий: у Кинопоиска их по двадцать. */
const REVIEWS_PAGE = 5;

export const FAKE_PASSWORD = 'test';
const PREFIX = 'kt-dev.';

export interface FakeBackend extends Backend {
  remote: {
    log(): string[];
    catalog(): Catalog;
    failNext(status: number): void;
    /** Что лежит в imdb.json; null — месячная сборка ещё не запускалась. */
    setMemory(file: MemoryFile | null): void;
  };
}

/** Фейковый репозиторий с данными, каким он лежит в kt-dev.remote. */
interface RemoteState {
  catalog: Catalog;
  sha: string;
  log: string[];
  /** Метка каталога: состояние, сохранённое с других данных, он заменяет. */
  seed?: string;
}

const initialState = (catalog: Catalog, seed?: string): RemoteState => ({
  catalog,
  sha: 'fake-1',
  log: [],
  ...(seed ? { seed } : {}),
});

/**
 * Малый — девять записей для тестов. Большой — они и ещё 44, чтобы списки dev-сервера без
 * снимка заполняли экран. Его метка — размер данных: правка фикстуры видна сразу.
 */
const BIG_CATALOG = {
  items: [...catalogFixture.items, ...devCatalog.items],
  tags: catalogFixture.tags,
};
const BIG_SEED = `big-${JSON.stringify(devCatalog).length}`;

/** Для тестов: фейковый репозиторий начинает с этого каталога. */
export function seedFakeRemote(
  storage: Storage,
  catalog: Catalog,
  sha = 'fake-1',
): void {
  createKv(PREFIX, storage).set('remote', { ...initialState(catalog), sha });
}

const DETAILS: Record<string, TmdbDetails> = {
  'movie:13': movie13,
  'movie:603': movie603,
  'tv:100088': tv100088,
  'tv:1399': tv1399,
};

/** Сериал фикстур, который ещё выходит (написан вручную, это не ответ TMDB). */
const AIRING = { id: 100088, season: 3, episodes: 7, aired: 4 };

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Его сезон вокруг сегодняшнего дня, серия в неделю: четвёртая вышла два дня назад, пятая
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
  const after = (days: number) => addDays(isoDay(now), days);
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

/** Dev-сервер и тесты: правки в localStorage, TMDB из фикстур или снимка, настоящей сети нет. */
export function createFakeBackend(
  opts: {
    storage?: Storage;
    images?: 'cdn' | 'local';
    /** По умолчанию у dev-сервера большой, у тестов малый. */
    catalog?: 'small' | 'big';
    /** Снимок настоящих данных: вместо фикстур, у dev-сервера. */
    snapshot?: Snapshot | null;
  } = {},
): FakeBackend {
  installNetworkGuard();
  const kv = createKv(PREFIX, opts.storage);
  const images = opts.images ?? import.meta.env.VITE_IMAGES;
  const big =
    (opts.catalog ??
      (import.meta.env.MODE === 'development' ? 'big' : 'small')) === 'big';
  const { snapshot } = opts;
  const seed = snapshot ? `real-${snapshot.date}` : big ? BIG_SEED : undefined;
  let failNext: number | null = null;
  let memory: MemoryFile | null = fakeMemoryFile(big);
  let memorySha = 1;
  // Прошлая сборка follow.json: по ней задача узнаёт дождавшихся.
  let followed: FollowFile | null = big && !snapshot ? DEV_PAST : null;
  let released: ReleasedFile | null = null;
  let snapshotMemory: Promise<ReturnType<typeof readMemory>> | undefined;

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
          fix(
            structuredClone(
              snapshot?.catalog ?? (big ? BIG_CATALOG : catalogFixture),
            ),
          ),
          seed,
        );
  };
  // Другой снимок — другой файл: копия устройства с прежнего ему не ровня.
  const shaOf = ({ sha }: Pick<RemoteState, 'sha'>) =>
    seed ? `${sha} ${seed}` : sha;
  const maybeFail = () => {
    if (failNext === null) return;
    const status = failNext;
    failNext = null;
    throw githubError(status);
  };

  const github: GithubClient = {
    async pull(known) {
      maybeFail();
      const state = load();
      const sha = shaOf(state);
      return known === sha ? null : { catalog: state.catalog, sha };
    },
    async imdb(known) {
      if (snapshot) {
        const sha = `snapshot-${snapshot.date}`;
        return { sha, text: sha === known ? null : await snapshot.imdb() };
      }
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
      // У снимка — его память и его ответы TMDB: в них даты настоящего каталога.
      const remembered = snapshot
        ? await (snapshotMemory ??= snapshot
            .imdb()
            .then((text) => readMemory(JSON.parse(text) as MemoryFile))
            .catch(() => null))
        : memory && readMemory(memory);
      const built = await buildFollow({
        catalog: load().catalog,
        inMemory: remembered
          ? (item) => remembered.title(item) !== null
          : () => true,
        prev: followed,
        released,
        today: isoDay(new Date()),
        ask: (item) =>
          (snapshot?.tmdb.details ?? jobDetails)(item.media, item.tmdb),
      });
      followed = built.file;
      released = built.released;
      const text = JSON.stringify(built.file);
      // Отпечаток текста — sha фейкового файла.
      const sha = `fake-follow-${chance(0, text).toString(16)}`;
      return { sha, text: sha === known ? null : text };
    },
    async push(c, sha, message) {
      maybeFail();
      const state = load();
      if (sha !== shaOf(state)) throw githubError(409);
      const next = `fake-${Number(state.sha.slice(5)) + 1}`;
      kv.set('remote', {
        catalog: structuredClone(c),
        sha: next,
        log: [...state.log, message],
        ...(seed ? { seed } : {}),
      });
      return { sha: shaOf({ sha: next }) };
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
          // По году — фильмы и сериалы этого года, без людей.
          (!year ||
            (r.release_date ?? r.first_air_date ?? '').startsWith(`${year}`)),
      );
      return {
        page,
        total_pages: Math.max(1, Math.ceil(found.length / SEARCH_PAGE)),
        results: found.slice((page - 1) * SEARCH_PAGE, page * SEARCH_PAGE),
      };
    },
    async trending(media, page = 1) {
      const films = page === 1 ? trendingMovie : trendingMovie2;
      return structuredClone(media === 'movie' ? films : trendingTv);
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
    // Английских описаний в фикстурах нет.
    english: async () => ({ overview: '' }),
    // Советы из ответа окна, одной страницей.
    async recommendations(media, id, page) {
      const found = DETAILS[`${media}:${id}`];
      if (!found) throw notFound();
      const results = found.recommendations?.results ?? [];
      return {
        page,
        total_pages: 1,
        results: page === 1 ? structuredClone(results) : [],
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
  // У любого фильма одни и те же рецензии, выдуманные.
  const kinopoisk: KinopoiskClient = {
    find: async () => 1,
    async reviews(_, page) {
      const { items, ...totals } = reviewsFixture;
      return {
        ...totals,
        total: items.length,
        totalPages: Math.ceil(items.length / REVIEWS_PAGE),
        items: items.slice((page - 1) * REVIEWS_PAGE, page * REVIEWS_PAGE),
      };
    },
  };
  // Задача follow.json — не сайт: тесты, следящие за тем, что сайт спрашивает у TMDB, её
  // запросов не видят.
  const jobDetails = tmdb.details;

  return {
    mode: 'fake',
    kvPrefix: PREFIX,
    testPassword: FAKE_PASSWORD,
    github: (cfg) => (cfg.gh ? github : null),
    tmdb: (cfg) => (cfg.tmdb ? (snapshot?.tmdb ?? tmdb) : null),
    // У dev-сервера кнопка есть и без ключа: в снимке каталога его может не быть.
    kinopoisk: (key) =>
      key || import.meta.env.MODE === 'development' ? kinopoisk : null,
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
