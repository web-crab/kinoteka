/** Рецензия, какой её отдаёт API; лишнего здесь нет. */
export interface RawReview {
  kinopoiskId: number;
  type?: string;
  positiveRating?: number;
  negativeRating?: number;
  title?: string | null;
  description?: string | null;
}

export interface RawReviews {
  total?: number;
  totalPages?: number;
  totalPositiveReviews?: number;
  totalNegativeReviews?: number;
  items?: RawReview[];
}

export interface KinopoiskClient {
  /** Номер фильма или сериала на Кинопоиске по номеру IMDb; null — там его нет. */
  find(imdb: string): Promise<number | null>;
  /** Рецензии по двадцать; первыми — у которых больше всего отметок «полезно». */
  reviews(id: number, page: number): Promise<RawReviews>;
}

const API = 'https://kinopoiskapiunofficial.tech/api/v2.2/films';

/** Сколько ждать ответа, мс: браузер сам ждал бы минутами. */
const PATIENCE = 15_000;

/**
 * Неофициальный API Кинопоиска (официального нет): отвечает браузеру напрямую. На ключ 500
 * запросов в сутки, поэтому заранее его не спрашивают.
 */
export function createKinopoiskClient(opts: {
  key: string;
  fetch?: typeof fetch;
}): KinopoiskClient {
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));

  async function get<T>(path: string, params: Record<string, string>) {
    const r = await send(`${API}${path}?${new URLSearchParams(params)}`, {
      headers: { 'X-API-KEY': opts.key },
      signal: AbortSignal.timeout(PATIENCE),
    });
    if (!r.ok) throw new Error(`Кинопоиск: ошибка ${r.status}`);
    return (await r.json()) as T;
  }

  return {
    async find(imdb) {
      const { items } = await get<{ items?: { kinopoiskId?: number }[] }>('', {
        imdbId: imdb,
      });
      return items?.[0]?.kinopoiskId ?? null;
    },
    reviews: (id, page) =>
      get(`/${id}/reviews`, {
        page: String(page),
        order: 'USER_POSITIVE_RATING_DESC',
      }),
  };
}
