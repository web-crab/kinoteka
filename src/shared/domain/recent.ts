import { KIND_NAMES } from './labels';
import type { Item } from './types';

/** Что поиск помнит на этом устройстве: открытое из него, новое первым. */
export interface Recent {
  titles: Item[];
}

const MAX_TITLES = 10;

export const EMPTY_RECENT: Recent = { titles: [] };

/** Что нужно карточке; статус она берёт из каталога, оценку — из памяти. */
function snapshot(item: Item): Item {
  const { id, tmdb, media, kind, title, orig, year, poster } = item;
  return { id, tmdb, media, kind, title, orig, year, poster };
}

/** Недавние, какие они сейчас в каталоге (статус, теги, тип), а кого там нет — как открыли. */
export function recentTitles(
  items: readonly Item[],
  titles: readonly Item[],
): Item[] {
  return titles.map((t) => items.find((i) => i.id === t.id) ?? t);
}

/** Ставит запись первой; повтор (по id) поднимается. */
export function addTitle(r: Recent, item: Item): Recent {
  const titles = [snapshot(item), ...r.titles.filter((t) => t.id !== item.id)];
  return { titles: titles.slice(0, MAX_TITLES) };
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');

function readTitle(raw: unknown): Item | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (
    typeof o.id !== 'string' ||
    typeof o.title !== 'string' ||
    typeof o.tmdb !== 'number' ||
    (o.media !== 'movie' && o.media !== 'tv') ||
    typeof o.kind !== 'string' ||
    !Object.hasOwn(KIND_NAMES, o.kind)
  ) {
    return null;
  }
  return snapshot({
    id: o.id,
    tmdb: o.tmdb,
    media: o.media,
    kind: o.kind as Item['kind'],
    title: o.title,
    orig: text(o.orig),
    year: text(o.year),
    poster: text(o.poster),
  });
}

/** Сохранённое, что бы там ни лежало: испорченное читается как пустое. */
export function readRecent(raw: unknown): Recent {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return EMPTY_RECENT;
  }
  const o = raw as Record<string, unknown>;
  const titles = Array.isArray(o.titles)
    ? o.titles.map(readTitle).filter((t): t is Item => t !== null)
    : [];
  return { titles: titles.slice(0, MAX_TITLES) };
}
