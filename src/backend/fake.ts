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
  TmdbListItem,
  TmdbPerson,
  TmdbSearchResponse,
} from '../shared/tmdb/types';
import accessFixture from './fixtures/access.json';
import catalogFixture from './fixtures/catalog.json';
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
}

const initialState = (catalog: Catalog): RemoteState => ({
  catalog,
  sha: 'fake-1',
  log: [],
});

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

// The best rated: fixture titles at their places (top.json: place → TMDB's answer), filler
// elsewhere: «Фильм № 5», no poster, a score that goes down with the place.
const TOP_PAGES = 13;
const FILLER = { movie: 900_000, tv: 800_000 };
const isFiller = (id: number) => id > FILLER.tv && id <= FILLER.movie + 250;

function filler(media: Media, place: number): TmdbListItem {
  const date = `${1950 + ((place * 7) % 75)}-01-01`;
  const named =
    media === 'movie'
      ? { title: `Фильм № ${place}`, release_date: date }
      : { name: `Сериал № ${place}`, first_air_date: date };
  return {
    id: FILLER[media] + place,
    ...named,
    poster_path: null,
    overview: '',
    genre_ids: [],
    vote_average: Math.round((9 - place * 0.005) * 1000) / 1000,
    vote_count: 1000,
  };
}

function topPage(media: Media, page: number): TmdbSearchResponse {
  if (page < 1 || page > TOP_PAGES) return { results: [] };
  const placed = (topFixture as Record<Media, Record<string, TmdbListItem>>)[
    media
  ];
  const results = Array.from({ length: 20 }, (_, i) => {
    const place = (page - 1) * 20 + i + 1;
    return structuredClone(placed[place]) ?? filler(media, place);
  });
  return { results };
}

/** Dev server and tests: data in localStorage, TMDB and OMDb from fixtures, no real network. */
export function createFakeBackend(
  opts: { storage?: Storage; images?: 'cdn' | 'local' } = {},
): FakeBackend {
  installNetworkGuard();
  const kv = createKv(PREFIX, opts.storage);
  const images = opts.images ?? import.meta.env.VITE_IMAGES;
  let failNext: number | null = null;

  const load = (): RemoteState => {
    const saved = kv.get<Partial<RemoteState> | null>('remote', null);
    return saved && typeof saved.sha === 'string'
      ? {
          catalog: fix(saved.catalog),
          sha: saved.sha,
          log: Array.isArray(saved.log) ? saved.log : [],
        }
      : initialState(fix(structuredClone(catalogFixture)));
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
      // A filler of the top: TMDB knows it, there is just nothing to tell.
      if (isFiller(id)) return { id };
      const found = (votes as Record<string, object>)[`${media}:${id}`];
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

  const omdbTitles = omdbFixture as Record<string, OmdbTitle>;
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
