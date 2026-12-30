import type { Kind, KindFilter, Status } from './types';

export interface StatusInfo {
  key: Status;
  name: string;
  color: string;
}

export const STATUSES: readonly StatusInfo[] = [
  { key: 'later', name: 'Напотом', color: 'var(--color-blue-500)' },
  { key: 'liked', name: 'Топчик', color: 'var(--color-accent)' },
  { key: 'watched', name: 'Смотрено', color: 'var(--color-emerald-500)' },
  { key: 'dropped', name: 'Брошено', color: 'var(--color-yellow-400)' },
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

/** Чей это топ: «73 в топе сериалов»; плашка ведёт только в топ типа, во «Всё» — нет. */
export const TOP_OF: Record<KindFilter, string> = {
  all: '',
  film: 'фильмов',
  series: 'сериалов',
  cartoon: 'мультфильмов',
  animseries: 'мультсериалов',
};

export const KIND_NAMES: Record<Kind, string> = {
  film: 'Фильм',
  series: 'Сериал',
  cartoon: 'Мультфильм',
  animseries: 'Мультсериал',
};

export const DEFAULT_REPO = 'web-crab/kinoteka-data';
