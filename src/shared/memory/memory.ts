import type { Item, Kind, KindFilter, Media } from '../domain/types';
import {
  sortPersonAwards,
  toAward,
  type Award,
  type AwardName,
  type PersonAward,
} from '../domain/awards';
import { KINDS, mediaOf, type TopRef } from './build';
import type { PrizesFile } from './globes';
import {
  readPersonPrizes,
  readRow,
  titleKey,
  unpackTitles,
  type PackedTitles,
  type TitleRow,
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
  /**
   * «Оскары» с категориями. В файле, собранном до 26.12.2026, — только числа: номер фильма
   * на TMDB → [победы, номинации].
   */
  oscars: PrizesFile | Record<string, [number, number]>;
  /** The Golden Globes; a file built before 24.12.2026 has none. */
  globes?: PrizesFile;
  /** «Эмми» с сайта Телеакадемии; в файле, собранном до их появления, нет. */
  emmys?: PrizesFile;
  /** The 250 best of each type, and of all (`all`): places of the four, the best first. */
  tops: Record<Kind, TopEntry[]> & { all: TopRef[] };
}

type Title = Pick<Item, 'media' | 'tmdb'>;

/** What the site reads from the memory: at once, by the TMDB id any list or record gives. */
export interface Memory {
  /**
   * What IMDb's datasets say of a title, as the file keeps it: the score, genres, a film's
   * minutes, a series' end, seasons and IMDb number (`toCard` makes them text); null when
   * the memory does not hold it.
   */
  title(title: Title): TitleRow | null;
  /**
   * A title's Oscars (films), Emmys and Golden Globes: of each the wins, else the
   * nominations. Apart from `title`: a short film has its Oscars, but no row.
   */
  awards(title: Title): readonly Award[];
  /** Награды человека по его номеру IMDb («nm0000401»): по одной, победы первыми. */
  personAwards(imdb: string): PersonAward[];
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

/** Премия записи с категориями; null — её нет. */
function prizeOf(
  name: AwardName,
  file: PrizesFile | undefined,
  title: Title,
): Award | null {
  const [won = [], lost = []] = file?.titles?.[titleKey(title)] ?? [];
  if (!file || !(won.length || lost.length)) return null;
  const names = (cats: readonly number[]) =>
    cats.flatMap((i) => file.cats[i] ?? []);
  return {
    ...toAward(name, won.length > 0, won.length || lost.length),
    categories: { wins: names(won), noms: names(lost) },
  };
}

function personPrizes(
  name: AwardName,
  file: PrizesFile | undefined,
  nm: number,
): PersonAward[] {
  return readPersonPrizes(file?.people?.[nm] ?? '').flatMap((p) => {
    const category = file?.cats[p.cat];
    if (!category) return [];
    const work = p.work && {
      media: p.work.startsWith('m') ? ('movie' as const) : ('tv' as const),
      tmdb: Number(p.work.slice(1)),
    };
    return [{ name, won: p.won, year: p.year, category, work: work || null }];
  });
}

/** «Оскары» прежнего файла, без категорий: он лежит на устройстве, пока не придёт новый. */
function oscarCount(
  file: Record<string, [number, number]>,
  title: Title,
): Award | null {
  const [won, noms] = (title.media === 'movie' && file[title.tmdb]) || [0, 0];
  return won || noms ? toAward('oscar', won > 0, won || noms) : null;
}

const hasCategories = (file: MemoryFile['oscars']): file is PrizesFile =>
  'cats' in file;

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
    title: (title) => readRow(tables[title.media], title.tmdb),
    awards(title) {
      return [
        hasCategories(oscars)
          ? prizeOf('oscar', oscars, title)
          : oscarCount(oscars, title),
        prizeOf('emmy', raw.emmys, title),
        prizeOf('globe', raw.globes, title),
      ].filter((a) => a !== null);
    },
    personAwards(imdb) {
      const nm = Number(/^nm(\d+)$/.exec(imdb)?.[1]);
      if (!nm) return [];
      return sortPersonAwards([
        ...personPrizes(
          'oscar',
          hasCategories(oscars) ? oscars : undefined,
          nm,
        ),
        ...personPrizes('emmy', raw.emmys, nm),
        ...personPrizes('globe', raw.globes, nm),
      ]);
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
