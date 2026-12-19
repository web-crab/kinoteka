import type { Kind, KindFilter, Status } from './types';

export interface StatusInfo {
  key: Status;
  name: string;
  color: string;
}

export const STATUSES: readonly StatusInfo[] = [
  { key: 'later', name: 'Напотом', color: 'var(--color-indigo-400)' },
  { key: 'liked', name: 'Топчик', color: 'var(--color-emerald-500)' },
  { key: 'meh', name: 'Пойдет', color: 'var(--color-amber-500)' },
  { key: 'disliked', name: 'Такое', color: 'var(--color-red-400)' },
  { key: 'dropped', name: 'Мимо', color: 'var(--color-slate-400)' },
];

export function isStatus(value: unknown): value is Status {
  return STATUSES.some((s) => s.key === value);
}

export function statusInfo(key: Status): StatusInfo {
  const info = STATUSES.find((s) => s.key === key);
  if (!info) throw new Error(`Unknown status: ${String(key)}`);
  return info;
}

export const KIND_FILTERS: readonly (readonly [KindFilter, string])[] = [
  ['all', 'Всё'],
  ['film', 'Фильмы'],
  ['series', 'Сериалы'],
  ['cartoon', 'Мультфильмы'],
  ['animseries', 'Мультсериалы'],
];

export function isKindFilter(value: unknown): value is KindFilter {
  return KIND_FILTERS.some(([key]) => key === value);
}

/** The tops, a type each, in the order of the types: the switch's name, the name of the way in. */
export const TOPS: readonly (readonly [Kind, string, string])[] = [
  ['film', 'Фильмы', 'Топ-250 фильмов'],
  ['series', 'Сериалы', 'Топ-250 сериалов'],
  ['cartoon', 'Мультфильмы', 'Топ-250 мультфильмов'],
  ['animseries', 'Мультсериалы', 'Топ-250 мультсериалов'],
];

export const KIND_NAMES: Record<Kind, string> = {
  film: 'Фильм',
  series: 'Сериал',
  cartoon: 'Мультфильм',
  animseries: 'Мультсериал',
};

export const DEFAULT_REPO = 'web-crab/kinoteka-data';
