import { normalize } from './filters';
import { KIND_NAMES } from './labels';
import type { Item } from './types';

/**
 * What the search remembers on this device: the last queries and the titles opened from
 * it, newest first. It lives in the browser only.
 */
export interface Recent {
  queries: string[];
  titles: Item[];
}

export const MAX_QUERIES = 6;
export const MAX_TITLES = 5;

export const EMPTY_RECENT: Recent = { queries: [], titles: [] };

const sameQuery = (a: string, b: string) =>
  normalize(a.trim()) === normalize(b.trim());

/** Puts the query first; a repeat (any case, ё or е) moves up in its newest spelling. */
export function addQuery(r: Recent, q: string): Recent {
  const text = q.trim();
  if (!text) return r;
  const queries = [text, ...r.queries.filter((x) => !sameQuery(x, text))];
  return { ...r, queries: queries.slice(0, MAX_QUERIES) };
}

export function removeQuery(r: Recent, q: string): Recent {
  return { ...r, queries: r.queries.filter((x) => x !== q) };
}

/** What a card needs; the status comes from the catalog and the score from TMDB. */
function snapshot(item: Item): Item {
  const { id, tmdb, media, kind, title, orig, year, poster } = item;
  return { id, tmdb, media, kind, title, orig, year, poster, overview: '' };
}

/** The recent titles as the catalog has them now (status, tags, kind), else as opened. */
export function recentTitles(
  items: readonly Item[],
  titles: readonly Item[],
): Item[] {
  return titles.map((t) => items.find((i) => i.id === t.id) ?? t);
}

/** Puts the title first; a repeat by id moves up. */
export function addTitle(r: Recent, item: Item): Recent {
  const titles = [snapshot(item), ...r.titles.filter((t) => t.id !== item.id)];
  return { ...r, titles: titles.slice(0, MAX_TITLES) };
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
    overview: '',
  });
}

/** The stored value, whatever it holds: anything broken reads as no history. */
export function readRecent(raw: unknown): Recent {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return EMPTY_RECENT;
  }
  const o = raw as Record<string, unknown>;
  const queries = Array.isArray(o.queries)
    ? o.queries.filter(
        (q): q is string => typeof q === 'string' && q.trim() !== '',
      )
    : [];
  const titles = Array.isArray(o.titles)
    ? o.titles.map(readTitle).filter((t): t is Item => t !== null)
    : [];
  return {
    queries: queries.slice(0, MAX_QUERIES),
    titles: titles.slice(0, MAX_TITLES),
  };
}
