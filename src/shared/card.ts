import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import type { Item, Kind, Media } from './domain/types';
import type { OmdbClient } from './omdb/client';
import { omdbInfo, type Award, type OmdbInfo } from './omdb/map';
import type { Memory } from './memory/memory';
import { useMemory } from './memory/queries';
import { useOmdb, useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { briefOf, type TitleBrief } from './tmdb/map';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;
const MONTH = 30 * 24 * HOUR;

/** What one title's card knows beyond its record: TMDB's brief and, when needed, OMDb's answer. */
export interface CardData {
  brief: TitleBrief;
  /**
   * OMDb's IMDb score and award, asked only for what the memory lacks: a series' Emmy, or a
   * title too new or too little known to be remembered. Null without an OMDb key, an IMDb
   * id or the need, or when OMDb failed.
   */
  omdb: OmdbInfo | null;
  /** OMDb failed (a wrong key, the daily limit): the card is asked again in an hour. */
  failed?: true;
}

/**
 * A card's data in one query: TMDB's brief, then OMDb by the IMDb id it gives, but only
 * when the memory does not tell: a series (for its Emmy) or a title it does not hold. Both
 * come at once, so a score never changes on screen. A film stays fresh a month (a free
 * OMDb key gives 1000 requests a day), a series a week (its seasons grow).
 */
function cardOptions(
  tmdb: TmdbClient | null,
  omdb: OmdbClient | null,
  memory: Memory | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    queryKey: ['card', media, id],
    queryFn: tmdb
      ? async (): Promise<CardData> => {
          const brief = briefOf(await tmdb.brief(media, id), media);
          const needed = media === 'tv' || memory?.rating(brief.imdb) == null;
          if (!omdb || !brief.imdb || !needed) return { brief, omdb: null };
          try {
            return { brief, omdb: omdbInfo(await omdb.title(brief.imdb)) };
          } catch {
            return { brief, omdb: null, failed: true };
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
 * What a title shows beyond its record, asked once its card is in sight (`seen`): one
 * query for the country, genres, a series' years and seasons (TMDB) and what OMDb has to
 * add; the IMDb score, the Oscars and the top place come from the memory (a cartoon among
 * cartoons). The card waits for the memory to be read, or it would ask OMDb for nothing.
 * The card and the title's window ask the same, so both show the same.
 */
export function useCard(
  item: Pick<Item, 'media' | 'tmdb'> & { kind?: Kind },
  seen: boolean,
): CardInfo {
  const tmdb = useTmdb();
  const omdb = useOmdb();
  const { memory, settled } = useMemory();
  const card = useQuery(
    cardOptions(
      seen && settled ? tmdb : null,
      omdb,
      memory,
      item.media,
      item.tmdb,
    ),
  );
  const brief = card.data?.brief;
  const imdb = brief?.imdb;
  const place =
    seen && item.kind && memory
      ? memory.tops[item.kind].findIndex((i) => i.tmdb === item.tmdb) + 1
      : 0;
  const oscar = item.media === 'movie' ? (memory?.oscar(imdb) ?? null) : null;
  return {
    rating: brief
      ? (memory?.rating(imdb) ?? card.data?.omdb?.imdb ?? null)
      : null,
    country: brief?.country ?? '',
    ended: brief?.ended,
    award: brief ? (oscar ?? card.data?.omdb?.award ?? null) : null,
    top: place || null,
    genres: brief?.genres ?? NONE,
    runtime: brief?.runtime ?? 0,
    seasons: brief?.seasons ?? 0,
    episodes: brief?.episodes ?? 0,
  };
}
