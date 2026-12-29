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

export class KinopoiskError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'KinopoiskError';
    this.status = status;
  }
}

const API = 'https://kinopoiskapiunofficial.tech/api/v2.2/films';

/** Сколько ждать ответа, мс: браузер сам ждал бы минутами. */
const PATIENCE = 15_000;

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
    let status: number;
    try {
      const r = await send(`${API}${path}?${new URLSearchParams(params)}`, {
        headers: { 'X-API-KEY': opts.key },
        signal: AbortSignal.timeout(PATIENCE),
      });
      // Тело тоже здесь: замолчать или оборваться может и оно.
      if (r.ok) return (await r.json()) as T;
      status = r.status;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'TimeoutError')
        throw new KinopoiskError(0, 'Кинопоиск не отвечает');
      // Без сети fetch падает с TypeError.
      if (e instanceof TypeError)
        throw new KinopoiskError(0, 'Нет связи с Кинопоиском');
      throw e;
    }
    throw new KinopoiskError(
      status,
      MESSAGES[status] ?? `Кинопоиск: ошибка ${status}`,
    );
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
