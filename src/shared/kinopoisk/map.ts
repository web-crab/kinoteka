import type { RawReview, RawReviews } from './client';

export interface Review {
  id: number;
  /** Хвалит, ругает, ни то ни другое; null — Кинопоиск не знает. */
  tone: 'good' | 'bad' | 'even' | null;
  /** '' — без даты. */
  year: string;
  author: string;
  /** '' — без заголовка. */
  title: string;
  /** Абзацы — через пустую строку. */
  text: string;
}

export interface ReviewsPage {
  /** Сколько всего хвалит и сколько ругает. */
  good: number;
  bad: number;
  list: Review[];
  /** Что просить дальше; null — это всё. */
  next: { id: number; page: number } | null;
}

export const NO_REVIEWS: ReviewsPage = {
  good: 0,
  bad: 0,
  list: [],
  next: null,
};

const TONES: Record<string, Review['tone']> = {
  POSITIVE: 'good',
  NEGATIVE: 'bad',
  NEUTRAL: 'even',
};

/** Текст без разметки: разбирает её браузер, в страницу она не попадает. */
function plain(html: string): string {
  const { body } = new DOMParser().parseFromString(
    html.replace(/<br\s*\/?>/gi, '\n'),
    'text/html',
  );
  return (body.textContent ?? '')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function mapReview(raw: RawReview): Review[] {
  const text = plain(raw.description ?? '');
  if (!text) return [];
  return [
    {
      id: raw.kinopoiskId,
      tone: TONES[raw.type ?? ''] ?? null,
      year: raw.date?.slice(0, 4) ?? '',
      author: raw.author ?? '',
      title: plain(raw.title ?? ''),
      text,
    },
  ];
}

/** На сколько «полезно» перевешивает «бесполезно». */
const weight = (r: RawReview) =>
  (r.positiveRating ?? 0) - (r.negativeRating ?? 0);

/**
 * Страница `page` рецензий фильма `id`. Кинопоиск ставит первыми те, что собрали больше всего
 * «полезно», а это самые спорные: «бесполезно» у них бывает вдвое больше. Такие уходят вниз
 * своей страницы; между страницами порядок его, чтобы «Ещё» не двигало прочитанное.
 */
export function mapReviews(
  id: number,
  page: number,
  raw: RawReviews,
): ReviewsPage {
  return {
    good: raw.totalPositiveReviews ?? 0,
    bad: raw.totalNegativeReviews ?? 0,
    list: [...(raw.items ?? [])]
      .sort((a, b) => weight(b) - weight(a))
      .flatMap(mapReview),
    next: page < (raw.totalPages ?? 1) ? { id, page: page + 1 } : null,
  };
}
