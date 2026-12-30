import type { Media } from '../domain/types';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbPerson,
  TmdbSearchResponse,
  TmdbSeason,
} from './types';

export interface TmdbClient {
  /**
   * Фильмы, сериалы и люди по запросу, страница в двадцать. С годом — фильмы, вышедшие в нём,
   * и сериалы, начавшиеся в нём: первые двадцать тех и других, без людей.
   */
  search(
    query: string,
    opts?: { page?: number; year?: number },
  ): Promise<TmdbSearchResponse>;
  /** Тренды этой недели: фильмы или сериалы, страница в двадцать. */
  trending(media: Media, page?: number): Promise<TmdbSearchResponse>;
  details(media: Media, id: number): Promise<TmdbDetails>;
  /** Описание по-английски: спрашивают, только когда русского нет. */
  english(media: Media, id: number): Promise<Pick<TmdbDetails, 'overview'>>;
  person(id: number): Promise<TmdbPerson>;
  /**
   * Похожее на фильм или сериал, страница в двадцать, самое близкое первым. Советует TMDB
   * только своё: к фильму — фильмы, к сериалу — сериалы.
   */
  recommendations(
    media: Media,
    id: number,
    page: number,
  ): Promise<TmdbSearchResponse>;
  /** Фильмы одной серии («Матрица»). */
  collection(id: number): Promise<TmdbCollection>;
  /** Серии сезона с датами: расписание идущего сериала. */
  season(id: number, season: number): Promise<TmdbSeason>;
  /** Сезон, выбранный в окне сериала: его описание и постоянные актёры. */
  seasonWindow(id: number, season: number): Promise<TmdbSeason>;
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

/** TMDB API v3 на русском. Токен v4 (начинается с eyJ) идёт как Bearer, ключ v3 — в api_key. */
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
      // Без сети fetch падает с TypeError.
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
    async search(query, { page = 1, year } = {}) {
      const params = { query: query.trim(), include_adult: 'false' };
      if (!year) {
        return get<TmdbSearchResponse>('/search/multi', {
          ...params,
          ...(page > 1 ? { page: String(page) } : {}),
        });
      }
      // У общего поиска нет года: фильмы и сериалы спрашиваются порознь, каждые по своему
      // году; фильмы первыми.
      const [films, series] = await Promise.all([
        get<TmdbSearchResponse>('/search/movie', {
          ...params,
          year: String(year),
        }),
        get<TmdbSearchResponse>('/search/tv', {
          ...params,
          first_air_date_year: String(year),
        }),
      ]);
      return {
        results: [
          ...films.results.map((r) => ({ ...r, media_type: 'movie' })),
          ...series.results.map((r) => ({ ...r, media_type: 'tv' })),
        ],
      };
    },
    trending: (media, page = 1) =>
      get(`/trending/${media}/week`, page > 1 ? { page: String(page) } : {}),
    // Возраст фильма — среди дат выхода; у сериала свои оценки возраста, а номер IMDb — среди
    // внешних. Кадры — без языка: на кадре с языком написано название. Видео — на русском и
    // английском: на одном русском у большинства трейлера нет.
    details: (media, id) =>
      get(`/${media}/${id}`, {
        append_to_response:
          media === 'movie'
            ? 'credits,recommendations,release_dates,images,videos'
            : 'credits,recommendations,content_ratings,external_ids,images,videos',
        include_image_language: 'null',
        include_video_language: 'ru,en',
      }),
    english: (media, id) => get(`/${media}/${id}`, { language: 'en-US' }),
    person: (id) =>
      get(`/person/${id}`, {
        append_to_response: 'combined_credits,external_ids,images,translations',
      }),
    recommendations: (media, id, page) =>
      get(`/${media}/${id}/recommendations`, { page: String(page) }),
    collection: (id) => get(`/collection/${id}`, {}),
    season: (id, season) =>
      get(`/tv/${id}/season/${season}`, {
        append_to_response: 'aggregate_credits',
      }),
    seasonWindow: (id, season) =>
      get(`/tv/${id}/season/${season}`, {
        append_to_response: 'credits,aggregate_credits',
      }),
  };
}
