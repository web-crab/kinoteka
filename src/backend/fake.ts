import type { SealedBox } from '../shared/crypto/seal';
import { fix } from '../shared/domain/catalog';
import { normalize } from '../shared/domain/filters';
import type { Catalog, Media } from '../shared/domain/types';
import { GithubError, type GithubClient } from '../shared/github/client';
import type { OmdbClient, OmdbTitle } from '../shared/omdb/client';
import { createKv } from '../shared/storage/kv';
import { TmdbError, type TmdbClient } from '../shared/tmdb/client';
import type { WikidataAnswer, WikidataClient } from '../shared/wikidata/client';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbPerson,
  TmdbSearchResponse,
} from '../shared/tmdb/types';
import accessFixture from './fixtures/access.json';
import catalogFixture from './fixtures/catalog.json';
import devCatalog from './fixtures/dev/catalog.json';
import devOmdb from './fixtures/dev/omdb.json';
import devVotes from './fixtures/dev/votes.json';
import omdbFixture from './fixtures/omdb.json';
import collection2344 from './fixtures/tmdb/collection-2344.json';
import movie13 from './fixtures/tmdb/movie-13.json';
import movie603 from './fixtures/tmdb/movie-603.json';
import person2975 from './fixtures/tmdb/person-2975.json';
import person6384 from './fixtures/tmdb/person-6384.json';
import person9340 from './fixtures/tmdb/person-9340.json';
import searchFixture from './fixtures/tmdb/search.json';
import topFixture from './fixtures/tmdb/top.json';
import tv1399 from './fixtures/tmdb/tv-1399.json';
import votes from './fixtures/tmdb/votes.json';
import wikidataFishburne from './fixtures/wikidata/nm0000401.json';
import wikidataMatrix from './fixtures/wikidata/tt0133093.json';
import { installNetworkGuard } from './guard';
import type { Backend } from './types';

export const FAKE_PASSWORD = 'kinoteka-test';
const PREFIX = 'kt-dev.';

export interface FakeBackend extends Backend {
  remote: {
    log(): string[];
    catalog(): Catalog;
    failNext(status: number): void;
  };
}

/** The fake data repo as stored under kt-dev.remote. */
interface RemoteState {
  catalog: Catalog;
  sha: string;
  log: string[];
  /** The big catalog's mark: a state saved from other data is replaced by it. */
  seed?: string;
}

const initialState = (catalog: Catalog, seed?: string): RemoteState => ({
  catalog,
  sha: 'fake-1',
  log: [],
  ...(seed ? { seed } : {}),
});

/**
 * Small: the tests' nine titles. Big: those and 41 more, so the dev server's lists
 * fill a screen. Its mark is the size of its data: an edit of the fixture shows at once.
 */
const BIG_CATALOG = {
  items: [...catalogFixture.items, ...devCatalog.items],
  tags: catalogFixture.tags,
};
const BIG_SEED = `big-${JSON.stringify(devCatalog).length}`;

/** Test helper: the fake data repo starts from this catalog. */
export function seedFakeRemote(storage: Storage, catalog: Catalog): void {
  createKv(PREFIX, storage).set('remote', initialState(catalog));
}

const DETAILS: Record<string, TmdbDetails> = {
  'movie:13': movie13,
  'movie:603': movie603,
  'tv:1399': tv1399,
};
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

// The best rated: fixture titles at their places (top.json: place → id), filler elsewhere.
const TOP_PAGES = 13;
function topPage(media: Media, page: number): TmdbSearchResponse {
  if (page < 1 || page > TOP_PAGES) return { results: [] };
  const placed: Record<string, number> = topFixture[media];
  const filler = media === 'movie' ? 900_000 : 800_000;
  const results = Array.from({ length: 20 }, (_, i) => {
    const place = (page - 1) * 20 + i + 1;
    return { id: placed[place] ?? filler + place };
  });
  return { results };
}

/** Dev server and tests: data in localStorage, TMDB and OMDb from fixtures, no real network. */
export function createFakeBackend(
  opts: {
    storage?: Storage;
    images?: 'cdn' | 'local';
    /** The dev server's default is big, the tests' small. */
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
  const briefs: Record<string, object> = big
    ? { ...votes, ...devVotes }
    : votes;
  let failNext: number | null = null;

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
    async search(query) {
      const q = normalize(query.trim());
      const response: TmdbSearchResponse = structuredClone(searchFixture);
      return {
        ...response,
        results: response.results.filter((r) =>
          [r.title, r.name, r.original_title, r.original_name].some((t) =>
            normalize(t).includes(q),
          ),
        ),
      };
    },
    async details(media: Media, id: number) {
      const found = DETAILS[`${media}:${id}`];
      if (!found) throw notFound();
      return structuredClone(found);
    },
    async brief(media: Media, id: number) {
      const found = briefs[`${media}:${id}`];
      if (!found) throw notFound();
      return { id, ...found };
    },
    async person(id) {
      const found = PEOPLE[id];
      if (!found) throw notFound();
      return structuredClone(found);
    },
    async topRated(media, page) {
      return topPage(media, page);
    },
    async collection(id) {
      const found = COLLECTIONS[id];
      if (!found) throw notFound();
      return structuredClone(found);
    },
  };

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
    },
  };
}
