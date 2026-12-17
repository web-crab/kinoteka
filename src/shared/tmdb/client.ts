import type { Media } from '../domain/types';
import type { TmdbDetails, TmdbPerson, TmdbSearchResponse } from './types';

export interface TmdbClient {
  search(query: string): Promise<TmdbSearchResponse>;
  details(media: Media, id: number): Promise<TmdbDetails>;
  /** The title alone, without lists: enough for a card (score, country, years, IMDb id). */
  brief(media: Media, id: number): Promise<TmdbDetails>;
  person(id: number): Promise<TmdbPerson>;
  /** One page (20 titles) of TMDB's best rated films or series. */
  topRated(media: Media, page: number): Promise<TmdbSearchResponse>;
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
    details: (media, id) =>
      get(`/${media}/${id}`, {
        append_to_response: 'credits,recommendations,similar',
      }),
    // A film carries imdb_id itself; a series has it among its external ids.
    brief: (media, id) =>
      get(
        `/${media}/${id}`,
        media === 'tv' ? { append_to_response: 'external_ids' } : {},
      ),
    person: (id) =>
      get(`/person/${id}`, { append_to_response: 'combined_credits' }),
    topRated: (media, page) =>
      get(`/${media}/top_rated`, { page: String(page) }),
  };
}
