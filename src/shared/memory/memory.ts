import type { Item, Kind, KindFilter, Media } from '../domain/types';
import type { Award } from '../omdb/map';
import { KINDS, mediaOf, type TopRef } from './build';
import {
  readRow,
  rowOf,
  unpackTitles,
  type PackedTitles,
  type TitleTable,
} from './codec';

/** A place of a top as the memory file keeps it: what a card needs. */
export interface TopEntry {
  imdb: string;
  tmdb: number;
  /** TMDB's name in Russian. */
  title: string;
  orig: string;
  year: string;
  /** TMDB's poster path; '' without one. */
  poster: string;
}

/** `imdb.json` of the data repo, written once a month by the build script. */
export interface MemoryFile {
  /**
   * 3: what a card shows of each title, by TMDB id. Before it: 1, the scores by IMDb id;
   * 2, the scores alone by TMDB id.
   */
  v: 3;
  /** When it was built: «2026-12-01». */
  date: string;
  /** IMDb's titles by TMDB id: TMDB numbers films (movie) and series (tv) apart. */
  titles: Record<Media, PackedTitles>;
  /** TMDB id of a film → [Oscars won, nominations]. */
  oscars: Record<string, [number, number]>;
  /** The 250 best of each type, and of all (`all`): places of the four, the best first. */
  tops: Record<Kind, TopEntry[]> & { all: TopRef[] };
}

type Title = Pick<Item, 'media' | 'tmdb'>;

/** What a card shows of a title beyond its record, from IMDb's datasets. */
export interface TitleFacts {
  /** IMDb's genres, up to three, alphabetical (English, as `GENRES`). */
  genres: readonly string[];
  /** A film: minutes; 0 unknown or a series. */
  runtime: number;
  /** A series: the year it ended, null while it runs; absent for a film. */
  ended?: string | null;
  /** A series: seasons and episodes aired; 0 for a film or unknown. */
  seasons: number;
  episodes: number;
  /** A series: its IMDb id, for OMDb's Emmys. */
  imdb?: string;
}

/** What the site reads from the memory: at once, by the TMDB id any list or record gives. */
export interface Memory {
  date: string;
  /** IMDb's score out of 10; null when the memory does not hold the title. */
  rating(title: Title): number | null;
  /** Genres, minutes, a series' years and seasons; null when the memory does not hold it. */
  facts(title: Title): TitleFacts | null;
  /** A film's Oscars as a card shows them: the wins, else the nominations; null without any. */
  oscar(title: Title): Award | null;
  /** The 250 best of each type and of all («Всё»), the best first, as catalog records. */
  tops: Record<KindFilter, Item[]>;
  /** A title's place in a top by its whole id, the first 1; null outside it. */
  place(top: KindFilter, title: Pick<Item, 'id'>): number | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isFile(raw: unknown): raw is MemoryFile {
  if (!isRecord(raw) || raw.v !== 3 || typeof raw.date !== 'string') {
    return false;
  }
  const { titles, oscars, tops } = raw;
  const isPacked = (p: unknown) =>
    isRecord(p) &&
    typeof p.ids === 'string' &&
    typeof p.scores === 'string' &&
    typeof p.genres === 'string';
  return (
    isRecord(titles) &&
    isPacked(titles.movie) &&
    isPacked(titles.tv) &&
    isRecord(oscars) &&
    isRecord(tops) &&
    KINDS.every((k) => Array.isArray(tops[k])) &&
    Array.isArray(tops.all)
  );
}

const toRecord = (e: TopEntry, kind: Kind): Item => {
  const media = mediaOf(kind);
  return {
    id: `${media}:${e.tmdb}`,
    tmdb: e.tmdb,
    media,
    kind,
    title: e.title,
    orig: e.orig,
    year: e.year,
    poster: e.poster,
    overview: '',
  };
};

/** The memory from the file as JSON gives it; null for a file of another shape. */
export function readMemory(raw: unknown): Memory | null {
  if (!isFile(raw)) return null;
  const tables: Record<Media, TitleTable> = {
    movie: unpackTitles(raw.titles.movie),
    tv: unpackTitles(raw.titles.tv),
  };
  const oscars = raw.oscars;
  const four = Object.fromEntries(
    KINDS.map((k) => [k, raw.tops[k].map((e) => toRecord(e, k))]),
  ) as Record<Kind, Item[]>;
  const tops: Record<KindFilter, Item[]> = {
    ...four,
    all: raw.tops.all.flatMap((ref) => {
      const item = Array.isArray(ref)
        ? four[ref[0] as Kind]?.[ref[1] as number]
        : undefined;
      return item ? [item] : [];
    }),
  };
  // A top's places by id, made when a card first asks.
  const places = new Map<KindFilter, Map<string, number>>();
  return {
    date: raw.date,
    rating(title) {
      const table = tables[title.media];
      const row = rowOf(table, title.tmdb);
      return row < 0 ? null : table.scores[row]! / 10;
    },
    facts(title) {
      const row = readRow(tables[title.media], title.tmdb);
      if (!row) return null;
      const facts: TitleFacts = {
        genres: row.genres,
        runtime: row.runtime ?? 0,
        seasons: row.seasons ?? 0,
        episodes: row.episodes ?? 0,
      };
      if (title.media === 'tv') {
        facts.ended = row.ended ? String(row.ended) : null;
        if (row.imdb) facts.imdb = `tt${String(row.imdb).padStart(7, '0')}`;
      }
      return facts;
    },
    oscar(title) {
      const [won, nominated] = (title.media === 'movie' &&
        oscars[title.tmdb]) || [0, 0];
      if (won) return { name: 'oscar', won: true, count: won };
      if (nominated) return { name: 'oscar', won: false, count: nominated };
      return null;
    },
    tops,
    place(top, title) {
      let at = places.get(top);
      if (!at) {
        at = new Map(tops[top].map((item, i) => [item.id, i + 1]));
        places.set(top, at);
      }
      return at.get(title.id) ?? null;
    },
  };
}
