import type { Item, Kind, Media } from '../domain/types';
import type { Award } from '../omdb/map';
import { KINDS, mediaOf } from './build';
import { unpackRatings, type PackedRatings } from './codec';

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
  /** 2: by TMDB id, as the site's lists give it, not by IMDb id. */
  v: 2;
  /** When it was built: «2026-12-01». */
  date: string;
  /** IMDb's scores by TMDB id: TMDB numbers films (movie) and series (tv) apart. */
  ratings: Record<Media, PackedRatings>;
  /** TMDB id of a film → [Oscars won, nominations]. */
  oscars: Record<string, [number, number]>;
  tops: Record<Kind, TopEntry[]>;
}

type Title = Pick<Item, 'media' | 'tmdb'>;

/** What the site reads from the memory: at once, by the TMDB id any list or record gives. */
export interface Memory {
  date: string;
  /** IMDb's score out of 10; null when the memory does not hold the title. */
  rating(title: Title): number | null;
  /** A film's Oscars as a card shows them: the wins, else the nominations; null without any. */
  oscar(title: Title): Award | null;
  /** The 250 best of each type, the best first, as catalog records. */
  tops: Record<Kind, Item[]>;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isFile(raw: unknown): raw is MemoryFile {
  if (!isRecord(raw) || raw.v !== 2 || typeof raw.date !== 'string') {
    return false;
  }
  const { ratings, oscars, tops } = raw;
  const isPacked = (p: unknown) =>
    isRecord(p) && typeof p.ids === 'string' && typeof p.scores === 'string';
  return (
    isRecord(ratings) &&
    isPacked(ratings.movie) &&
    isPacked(ratings.tv) &&
    isRecord(oscars) &&
    isRecord(tops) &&
    KINDS.every((k) => Array.isArray(tops[k]))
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
  const ratings = {
    movie: unpackRatings(raw.ratings.movie),
    tv: unpackRatings(raw.ratings.tv),
  };
  const oscars = raw.oscars;
  const tops = Object.fromEntries(
    KINDS.map((k) => [k, raw.tops[k].map((e) => toRecord(e, k))]),
  ) as Record<Kind, Item[]>;
  return {
    date: raw.date,
    rating(title) {
      const score = ratings[title.media].get(title.tmdb);
      return score === undefined ? null : score / 10;
    },
    oscar(title) {
      const [won, nominated] = (title.media === 'movie' &&
        oscars[title.tmdb]) || [0, 0];
      if (won) return { name: 'oscar', won: true, count: won };
      if (nominated) return { name: 'oscar', won: false, count: nominated };
      return null;
    },
    tops,
  };
}
