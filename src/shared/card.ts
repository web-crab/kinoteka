import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { genreNames } from './domain/titleMeta';
import type { Item, Kind, Media } from './domain/types';
import type { OmdbClient } from './omdb/client';
import { omdbInfo, type Award, type OmdbInfo } from './omdb/map';
import { useMemory } from './memory/queries';
import { useOmdb } from './sources';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

/** OMDb's answer for a card; `failed` (a wrong key, the daily limit): asked again in an hour. */
export interface OmdbAnswer {
  /** Null when OMDb does not know the title. */
  info: OmdbInfo | null;
  failed?: true;
}

/**
 * OMDb's answer for a series' Emmy: the one thing the memory does not hold. Asked only by
 * a card in sight; a free OMDb key gives 1000 requests a day.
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
    staleTime: (query) => (query.state.data?.failed ? HOUR : WEEK),
  });
}

export interface CardInfo {
  /**
   * IMDb's score, from the memory. Null: the memory does not hold the title (too new or
   * too little known), the card shows «—». Undefined: no memory (yet).
   */
  rating: number | null | undefined;
  /** A series: the year it ended, null while it runs; undefined for a film or unknown. */
  ended: string | null | undefined;
  /** A film's Oscars (the memory's) or a series' Emmys (OMDb's); null without them. */
  award: Award | null;
  /** The place among the 250 best of the title's type; null outside them or while the type is unknown. */
  top: number | null;
  /** Up to two genres in Russian. */
  genres: readonly string[];
  /** A film: minutes; 0 when unknown. */
  runtime: number;
  /** A series: seasons and episodes; 0 when unknown. */
  seasons: number;
  episodes: number;
}

const NONE: readonly string[] = [];

/**
 * What a title shows beyond its record, all from the memory by the TMDB id: IMDb's score,
 * the Oscars, the top place, genres, minutes, a series' years and seasons. At once,
 * asking nobody, in sight or not. A series in sight (`seen`) asks OMDb for its Emmys by
 * the IMDb id the memory keeps. The card and the title's window ask the same, so both
 * show the same.
 */
export function useCard(
  item: Pick<Item, 'media' | 'tmdb'> & { kind?: Kind },
  seen: boolean,
): CardInfo {
  const omdb = useOmdb();
  const { memory } = useMemory();
  const facts = memory?.facts(item) ?? null;
  const imdb = facts?.imdb ?? '';
  const answer = useQuery(
    omdbOptions(seen && imdb ? omdb : null, item.media, imdb),
  ).data;
  const place =
    memory && item.kind
      ? memory.tops[item.kind].findIndex((i) => i.tmdb === item.tmdb) + 1
      : 0;
  return {
    rating: memory ? memory.rating(item) : undefined,
    ended: facts?.ended,
    award: memory?.oscar(item) ?? answer?.info?.award ?? null,
    top: place || null,
    genres: facts ? genreNames(facts.genres) : NONE,
    runtime: facts?.runtime ?? 0,
    seasons: facts?.seasons ?? 0,
    episodes: facts?.episodes ?? 0,
  };
}

/** IMDb's scores of any titles, to sort them by. */
export interface ImdbScores {
  /** The memory has been read, or there is none: the order will hold. */
  ready: boolean;
  /** The memory's score; null for a title it does not hold, or without a memory. */
  rating(item: Pick<Item, 'media' | 'tmdb'>): number | null;
}

/** IMDb's scores from the memory, by the TMDB id any list gives: no request at all. */
export function useImdbScores(): ImdbScores {
  const { memory, settled } = useMemory();
  return {
    ready: settled,
    rating: (item) => memory?.rating(item) ?? null,
  };
}
