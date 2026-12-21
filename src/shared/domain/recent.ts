import { normalize } from './filters';
import { KIND_NAMES } from './labels';
import type { Catalog, Item, Recipe } from './types';

/**
 * What the search remembers on this device: the titles opened from it, newest first. It
 * lives in the browser only; the queries are in the data file, the same on every device.
 */
export interface Recent {
  titles: Item[];
}

export const MAX_QUERIES = 8;
export const MAX_TITLES = 10;

export const EMPTY_RECENT: Recent = { titles: [] };

const sameQuery = (a: string, b: string) =>
  normalize(a.trim()) === normalize(b.trim());

/**
 * The last queries of the search, newest first: `searches` of the data file. A file
 * without the field (written before it was there) or with anything else in it has none.
 */
export function queriesOf(c: Catalog): string[] {
  const raw: unknown = c.searches;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((q): q is string => typeof q === 'string' && q.trim() !== '')
    .slice(0, MAX_QUERIES);
}

/** Puts the query first; a repeat (any case, ё or е) moves up in its newest spelling. */
export function rememberQuery(q: string): Recipe {
  return (c) => {
    const text = q.trim();
    if (!text) return;
    c.searches = [
      text,
      ...queriesOf(c).filter((x) => !sameQuery(x, text)),
    ].slice(0, MAX_QUERIES);
  };
}

export function forgetQuery(q: string): Recipe {
  return (c) => {
    c.searches = queriesOf(c).filter((x) => x !== q);
  };
}

export function forgetQueries(): Recipe {
  return (c) => {
    c.searches = [];
  };
}

/** The commit of a change of the queries, in the data repository. */
export const queryMessage = {
  remember: (q: string) => `search: ${q.trim()}`,
  forget: (q: string) => `-search: ${q}`,
  clear: () => 'clear searches',
};

/** What a card needs; the status comes from the catalog and the score from the memory. */
function snapshot(item: Item): Item {
  const { id, tmdb, media, kind, title, orig, year, poster } = item;
  return { id, tmdb, media, kind, title, orig, year, poster };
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

/** The stored value, whatever it holds: anything broken reads as no history. */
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
