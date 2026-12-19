import type { SealedBox } from '../shared/crypto/seal';
import { fix, kindOf } from '../shared/domain/catalog';
import { normalize } from '../shared/domain/filters';
import type { Catalog, Kind, Media } from '../shared/domain/types';
import { GithubError, type GithubClient } from '../shared/github/client';
import type { OmdbClient, OmdbTitle } from '../shared/omdb/client';
import type { MemoryFile } from '../shared/memory/memory';
import { createKv } from '../shared/storage/kv';
import { TmdbError, type TmdbClient } from '../shared/tmdb/client';
import { ANIMATION } from '../shared/tmdb/map';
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
import { fakeMemoryFile } from './fakeMemory';
import { installNetworkGuard } from './guard';
import type { Backend } from './types';

export const FAKE_PASSWORD = 'kinoteka-test';
const PREFIX = 'kt-dev.';

export interface FakeBackend extends Backend {
  remote: {
    log(): string[];
    catalog(): Catalog;
    failNext(status: number): void;
    /** What imdb.json holds; null: the monthly build has not run yet. */
    setMemory(file: MemoryFile | null): void;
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

// The best of a type, as discover answers a top's conditions: fixture titles at their places
// (top.json: place → TMDB's answer, a title in the top of its type: a film with animation
// among cartoons), filler elsewhere: «Мультфильм № 5», no poster, a score that goes down
// with the place. Only animation asked for or not tells the tops of one media apart; sorted
// by votes, the answer is the same list.
const TOP_PAGES = 13;
const FILLER: Record<Kind, [number, string]> = {
  film: [9_000_000, 'Фильм'],
  cartoon: [9_100_000, 'Мультфильм'],
  series: [8_000_000, 'Сериал'],
  animseries: [8_100_000, 'Мультсериал'],
};
const isFiller = (id: number) => id > 8_000_000 && id <= 9_100_250;

function filler(media: Media, kind: Kind, place: number): TmdbListItem {
  const date = `${1950 + ((place * 7) % 75)}-01-01`;
  const [base, word] = FILLER[kind];
  const named =
    media === 'movie'
      ? { title: `${word} № ${place}`, release_date: date }
      : { name: `${word} № ${place}`, first_air_date: date };
  return {
    id: base + place,
    ...named,
    poster_path: null,
    overview: '',
    genre_ids: kind === 'cartoon' || kind === 'animseries' ? [ANIMATION] : [],
    vote_average: Math.round((9 - place * 0.005) * 1000) / 1000,
    vote_count: 1000,
  };
}

function topPage(
  media: Media,
  params: Record<string, string>,
): TmdbSearchResponse {
  const page = Number(params.page ?? 1);
  if (page < 1 || page > TOP_PAGES) return { results: [] };
  const animated = (params.with_genres ?? '').split(/[,|]/).includes('16');
  const kind = kindOf(media, animated ? [ANIMATION] : []);
  const placed = (topFixture as Record<Media, Record<string, TmdbListItem>>)[
    media
  ];
  const results = Array.from({ length: 20 }, (_, i) => {
    const place = (page - 1) * 20 + i + 1;
    const title = placed[place];
    const stand = filler(media, kind, place);
    // Every title has the votes and the score of its place: the weighted order keeps
    // the places. A fixture title's own score comes with its brief.
    return title && kindOf(media, title.genre_ids ?? []) === kind
      ? {
          ...structuredClone(title),
          vote_average: stand.vote_average,
          vote_count: stand.vote_count,
        }
      : stand;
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
  let memory: MemoryFile | null = fakeMemoryFile();
  let memorySha = 1;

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
    async imdb(known) {
      if (!memory) return null;
      const sha = `fake-imdb-${memorySha}`;
      return { sha, text: sha === known ? null : JSON.stringify(memory) };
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
    async discover(media, params) {
      return topPage(media, params);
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
      setMemory(file) {
        memory = file;
        memorySha++;
      },
    },
  };
}
