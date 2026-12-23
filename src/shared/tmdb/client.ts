import type { Media } from '../domain/types';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbPerson,
  TmdbSearchResponse,
  TmdbSeason,
} from './types';

export interface TmdbClient {
  search(query: string): Promise<TmdbSearchResponse>;
  details(media: Media, id: number): Promise<TmdbDetails>;
  person(id: number): Promise<TmdbPerson>;
  /** The films of one series («Матрица»). */
  collection(id: number): Promise<TmdbCollection>;
  /** A season's episodes with their dates: a running series' schedule. */
  season(id: number, season: number): Promise<TmdbSeason>;
}

export class TmdbError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'TmdbError';
    this.status = status;
  }
}

const API = 'https://api.themoviedb.org/3';

/** TMDB API v3 in Russian. A v4 token (starts with eyJ) goes as Bearer, a v3 key as api_key. */
export function createTmdbClient(opts: {
  key: string;
  fetch?: typeof fetch;
}): TmdbClient {
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const bearer = opts.key.startsWith('eyJ');

  async function get<T>(path: string, params: Record<string, string>) {
    const url = new URL(API + path);
    for (const [k, v] of Object.entries({ language: 'ru-RU', ...params })) {
      url.searchParams.set(k, v);
    }
    if (!bearer) url.searchParams.set('api_key', opts.key);
    let r: Response;
    try {
      r = await send(url.href, {
        headers: bearer ? { Authorization: `Bearer ${opts.key}` } : {},
      });
    } catch (e) {
      // fetch rejects with a TypeError when there is no network.
      if (e instanceof TypeError) throw new TmdbError(0, 'Нет связи с TMDB');
      throw e;
    }
    if (!r.ok) {
      throw new TmdbError(
        r.status,
        r.status === 401 ? 'TMDB не принял ключ' : `TMDB: ошибка ${r.status}`,
      );
    }
    return (await r.json()) as T;
  }

  return {
    search: (query) =>
      get('/search/multi', { query: query.trim(), include_adult: 'false' }),
    // The age mark of a film is among its release dates; a series has its own ratings and
    // keeps the IMDb id among the external ids. The frames come without a language: a
    // frame with one has the title written on it. The videos in Russian and in English:
    // asked in Russian alone, most titles have no trailer.
    details: (media, id) =>
      get(`/${media}/${id}`, {
        append_to_response:
          media === 'movie'
            ? 'credits,recommendations,similar,release_dates,images,videos'
            : 'credits,recommendations,similar,content_ratings,external_ids,images,videos',
        include_image_language: 'null',
        include_video_language: 'ru,en',
      }),
    person: (id) =>
      get(`/person/${id}`, {
        append_to_response: 'combined_credits,external_ids,images',
      }),
    collection: (id) => get(`/collection/${id}`, {}),
    season: (id, season) => get(`/tv/${id}/season/${season}`, {}),
  };
}
