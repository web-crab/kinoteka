/** Рецензия, какой её отдаёт API; лишнего здесь нет. */
export interface RawReview {
  kinopoiskId: number;
  type?: string;
  /** «2010-09-05T20:37:00». */
  date?: string;
  positiveRating?: number;
  negativeRating?: number;
  author?: string;
  title?: string | null;
  description?: string | null;
}

export interface RawReviews {
  total?: number;
  totalPages?: number;
  totalPositiveReviews?: number;
  totalNegativeReviews?: number;
  totalNeutralReviews?: number;
  items?: RawReview[];
}

export interface KinopoiskClient {
  /** Номер фильма или сериала на Кинопоиске по номеру IMDb; null — там его нет. */
  find(imdb: string): Promise<number | null>;
  /** Рецензии по двадцать; первыми — у которых больше всего отметок «полезно». */
  reviews(id: number, page: number): Promise<RawReviews>;
}

export class KinopoiskError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'KinopoiskError';
    this.status = status;
  }
}

const API = 'https://kinopoiskapiunofficial.tech/api/v2.2/films';

const MESSAGES: Record<number, string> = {
  401: 'Кинопоиск не принял ключ',
  402: 'Запросы к Кинопоиску на сегодня кончились',
};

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
    let r: Response;
    try {
      r = await send(`${API}${path}?${new URLSearchParams(params)}`, {
        headers: { 'X-API-KEY': opts.key },
      });
    } catch (e) {
      // Без сети fetch падает с TypeError.
      if (e instanceof TypeError)
        throw new KinopoiskError(0, 'Нет связи с Кинопоиском');
      throw e;
    }
    if (!r.ok) {
      throw new KinopoiskError(
        r.status,
        MESSAGES[r.status] ?? `Кинопоиск: ошибка ${r.status}`,
      );
    }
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
