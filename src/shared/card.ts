import {
  queryOptions,
  skipToken,
  useQueries,
  useQuery,
} from '@tanstack/react-query';
import type { Item, Kind, Media } from './domain/types';
import type { OmdbClient } from './omdb/client';
import { omdbInfo, type Award, type OmdbInfo } from './omdb/map';
import { useMemory } from './memory/queries';
import { useOmdb, useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { briefOf, type TitleBrief } from './tmdb/map';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;
const MONTH = 30 * 24 * HOUR;

/**
 * TMDB's brief of a title: the IMDb id, the country, the genres, a series' years. A film
 * stays fresh a month, a series a week (its seasons grow). A card asks it once in sight, a
 * sort by IMDb for every title it sorts; both share it.
 */
function briefOptions(tmdb: TmdbClient | null, media: Media, id: number) {
  return queryOptions({
    queryKey: ['card', media, id],
    queryFn: tmdb
      ? async (): Promise<TitleBrief> => briefOf(await tmdb.brief(media, id), media)
      : skipToken,
    staleTime: media === 'tv' ? WEEK : MONTH,
  });
}

/** OMDb's answer for a card; `failed` (a wrong key, the daily limit): asked again in an hour. */
export interface OmdbAnswer {
  /** Null when OMDb does not know the title. */
  info: OmdbInfo | null;
  failed?: true;
}

/**
 * OMDb's IMDb score and award, asked only by a card in sight and only for what the memory
 * lacks: a series' Emmy, or a title too new or too little known to be remembered. A free
 * OMDb key gives 1000 requests a day.
 */
function omdbOptions(omdb: OmdbClient | null, media: Media, imdb: string) {
  return queryOptions({
    queryKey: ['omdb', media, imdb],
    queryFn: omdb
      ? async (): Promise<OmdbAnswer> => {
          try {
            return { info: omdbInfo(await omdb.title(imdb)) };
          } catch {
            return { info: null, failed: true };
          }
        }
      : skipToken,
    staleTime: (query) =>
      query.state.data?.failed ? HOUR : media === 'tv' ? WEEK : MONTH,
  });
}

export interface CardInfo {
  /** IMDb's score: the memory's, else OMDb's; null until the card's data has come or without one. */
  rating: number | null;
  /** ISO code of the country of origin; '' while unknown. */
  country: string;
  /** A series: the year it ended, null while it runs; undefined for a film or unknown. */
  ended: string | null | undefined;
  /** The Oscar (the memory's, else OMDb's) or the Emmy (OMDb's); null without one. */
  award: Award | null;
  /** The place among the 250 best of the title's type; null outside them or while the type is unknown. */
  top: number | null;
  /** Up to two genres as TMDB names them. */
  genres: readonly string[];
  /** A film: minutes; 0 when unknown. */
  runtime: number;
  /** A series: seasons and episodes; 0 when unknown. */
  seasons: number;
  episodes: number;
}

const NONE: readonly string[] = [];

/**
 * What a title shows beyond its record, asked once its card is in sight (`seen`): TMDB's
 * brief for the country, genres, a series' years and seasons; the IMDb score, the Oscars
 * and the top place from the memory (a cartoon among cartoons); OMDb only for what the
 * memory lacks, once it has been read. The card shows it all at once: nothing until the
 * memory is read and OMDb, where asked, has answered, so a score never changes on screen.
 * The card and the title's window ask the same, so both show the same.
 */
export function useCard(
  item: Pick<Item, 'media' | 'tmdb'> & { kind?: Kind },
  seen: boolean,
): CardInfo {
  const tmdb = useTmdb();
  const omdb = useOmdb();
  const { memory, settled } = useMemory();
  const brief = useQuery(
    briefOptions(seen ? tmdb : null, item.media, item.tmdb),
  ).data;
  const imdb = brief?.imdb ?? '';
  const wanted =
    omdb !== null &&
    settled &&
    imdb !== '' &&
    (item.media === 'tv' || memory?.rating(imdb) == null);
  const answer = useQuery(
    omdbOptions(seen && wanted ? omdb : null, item.media, imdb),
  ).data;
  const ready = brief && settled && !(wanted && !answer) ? brief : undefined;
  const place =
    seen && item.kind && memory
      ? memory.tops[item.kind].findIndex((i) => i.tmdb === item.tmdb) + 1
      : 0;
  const oscar = item.media === 'movie' ? (memory?.oscar(imdb) ?? null) : null;
  return {
    rating: ready
      ? (memory?.rating(imdb) ?? answer?.info?.imdb ?? null)
      : null,
    country: ready?.country ?? '',
    ended: ready?.ended,
    award: ready ? (oscar ?? answer?.info?.award ?? null) : null,
    top: place || null,
    genres: ready?.genres ?? NONE,
    runtime: ready?.runtime ?? 0,
    seasons: ready?.seasons ?? 0,
    episodes: ready?.episodes ?? 0,
  };
}

/** IMDb's score and votes of many titles, to sort them by. */
export interface ImdbOf {
  /** Every brief has come or failed, and the memory has been read: the order will hold. */
  ready: boolean;
  /** The memory's score; null for a title it does not hold. */
  rating(item: Pick<Item, 'media' | 'tmdb'>): number | null;
  /** About how many voted on IMDb; null as for the score. */
  votes(item: Pick<Item, 'media' | 'tmdb'>): number | null;
}

/**
 * IMDb's score and votes of every title, to sort by: TMDB's brief of each gives its IMDb
 * id (a request a title, kept a month like a card's), the memory the numbers. OMDb is
 * not asked: what the memory does not hold goes unsorted.
 */
export function useImdbOf(
  items: readonly Pick<Item, 'media' | 'tmdb'>[],
): ImdbOf {
  const tmdb = useTmdb();
  const { memory, settled } = useMemory();
  const briefs = useQueries({
    queries: items.map((i) => briefOptions(tmdb, i.media, i.tmdb)),
    combine: (results) => ({
      pending: tmdb !== null && results.some((r) => r.isPending),
      imdb: new Map(
        results.map((r, n) => [
          `${items[n]!.media}:${items[n]!.tmdb}`,
          r.data?.imdb,
        ]),
      ),
    }),
  });
  const imdbOf = (i: Pick<Item, 'media' | 'tmdb'>) =>
    briefs.imdb.get(`${i.media}:${i.tmdb}`) ?? undefined;
  return {
    ready: settled && !briefs.pending,
    rating: (i) => memory?.rating(imdbOf(i)) ?? null,
    votes: (i) => memory?.votes(imdbOf(i)) ?? null,
  };
}
