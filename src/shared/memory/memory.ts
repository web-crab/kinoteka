import type { Item, Kind } from '../domain/types';
import type { Award } from '../omdb/map';
import { KINDS, mediaOf } from './build';
import { imdbNumber, unpackRatings, type PackedRatings } from './codec';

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
  /** 2: the votes beside the scores. */
  v: 2;
  /** When it was built: «2026-12-01». */
  date: string;
  ratings: PackedRatings;
  /** IMDb number without «tt» → [Oscars won, nominations]. */
  oscars: Record<string, [number, number]>;
  tops: Record<Kind, TopEntry[]>;
}

/** What the site reads from the memory. */
export interface Memory {
  date: string;
  /** IMDb's score out of 10; null when the memory does not hold the title. */
  rating(imdb: string | undefined): number | null;
  /** About how many voted on IMDb (within some 6 %): enough to sort by; null as for the score. */
  votes(imdb: string | undefined): number | null;
  /** The Oscars a card shows: the wins, else the nominations; null without any. */
  oscar(imdb: string | undefined): Award | null;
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
  return (
    isRecord(ratings) &&
    typeof ratings.ids === 'string' &&
    typeof ratings.scores === 'string' &&
    typeof ratings.votes === 'string' &&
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
  const ratings = unpackRatings(raw.ratings);
  const oscars = raw.oscars;
  const tops = Object.fromEntries(
    KINDS.map((k) => [k, raw.tops[k].map((e) => toRecord(e, k))]),
  ) as Record<Kind, Item[]>;
  return {
    date: raw.date,
    rating(imdb) {
      const n = imdbNumber(imdb);
      const rated = n === null ? undefined : ratings.get(n);
      return rated ? rated.score10 / 10 : null;
    },
    votes(imdb) {
      const n = imdbNumber(imdb);
      return (n !== null && ratings.get(n)?.votes) || null;
    },
    oscar(imdb) {
      const n = imdbNumber(imdb);
      const [won, nominated] = (n !== null && oscars[n]) || [0, 0];
      if (won) return { name: 'oscar', won: true, count: won };
      if (nominated) return { name: 'oscar', won: false, count: nominated };
      return null;
    },
    tops,
  };
}
