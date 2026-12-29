import { fullDay } from '../domain/schedule';
import type { RawReview, RawReviews } from './client';

export interface Review {
  id: number;
  /** Хвалит, ругает, ни то ни другое; null — Кинопоиск не знает. */
  tone: 'good' | 'bad' | 'even' | null;
  /** «5 сентября 2010»; '' — без даты. */
  date: string;
  author: string;
  /** '' — без заголовка. */
  title: string;
  /** Абзацы — через пустую строку. */
  text: string;
  /** Скольким она показалась полезной. */
  useful: number;
}

export interface ReviewsPage {
  total: number;
  /** Сколько всего хвалит и сколько ругает. */
  good: number;
  bad: number;
  list: Review[];
  /** Что просить дальше; null — это всё. */
  next: { id: number; page: number } | null;
}

export const NO_REVIEWS: ReviewsPage = {
  total: 0,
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
      date: raw.date ? fullDay(raw.date.slice(0, 10)) : '',
      author: raw.author ?? '',
      title: plain(raw.title ?? ''),
      text,
      useful: raw.positiveRating ?? 0,
    },
  ];
}

/** Страница `page` рецензий фильма `id`. */
export function mapReviews(
  id: number,
  page: number,
  raw: RawReviews,
): ReviewsPage {
  return {
    total: raw.total ?? 0,
    good: raw.totalPositiveReviews ?? 0,
    bad: raw.totalNegativeReviews ?? 0,
    list: (raw.items ?? []).flatMap(mapReview),
    next: page < (raw.totalPages ?? 1) ? { id, page: page + 1 } : null,
  };
}
