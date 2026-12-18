import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useOmdb, useTmdb } from '../../app/context';
import type { Item, Media } from '../../shared/domain/types';
import type { OmdbClient } from '../../shared/omdb/client';
import { omdbInfo, type Award, type OmdbInfo } from '../../shared/omdb/map';
import type { TmdbClient } from '../../shared/tmdb/client';
import { briefOf, type TitleBrief } from '../../shared/tmdb/map';
import { topOptions } from '../../shared/tmdb/queries';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;
const MONTH = 30 * 24 * HOUR;

/** What one title's card knows beyond its record: TMDB's brief and OMDb's answer, together. */
export interface CardData {
  brief: TitleBrief;
  /** The IMDb score and the main award; null without an OMDb key or an IMDb id, or when OMDb failed. */
  omdb: OmdbInfo | null;
  /** OMDb failed (a wrong key, the daily limit): the card is asked again in an hour. */
  failed?: true;
}

/**
 * A card's data in one query: TMDB's brief, then OMDb by the IMDb id it gives. Both come
 * at once, so a score never changes on screen. A film stays fresh a month (a free OMDb key
 * gives 1000 requests a day), a series a week (its seasons grow).
 */
export function cardOptions(
  tmdb: TmdbClient | null,
  omdb: OmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    queryKey: ['card', media, id],
    queryFn: tmdb
      ? async (): Promise<CardData> => {
          const brief = briefOf(await tmdb.brief(media, id), media);
          if (!omdb || !brief.imdb) return { brief, omdb: null };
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

/** The score a card shows once its data has come: IMDb's, else TMDB's. */
export function scoreOf(
  item: Pick<Item, 'rating'>,
  data: CardData | undefined,
): number | null {
  return data?.omdb?.imdb ?? data?.brief.rating ?? item.rating ?? null;
}

export interface CardInfo {
  /** IMDb's score, else TMDB's; null until the card's data has come. */
  rating: number | null;
  /** ISO code of the country of origin; '' while unknown. */
  country: string;
  /** A series: the year it ended, null while it runs; undefined for a film or unknown. */
  ended: string | null | undefined;
  /** The Oscar or the Emmy; null without one. */
  award: Award | null;
  /** The place among TMDB's 250 best films or series; null outside them. */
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
 * What a card shows beyond its record, asked once the card is in sight (`seen`): one
 * query for the country, genres, a series' years and seasons (TMDB), the IMDb score and
 * the main award (OMDb); the top place comes from TMDB's list of the 250 best.
 */
export function useCardInfo(
  item: Pick<Item, 'media' | 'tmdb' | 'rating'>,
  seen: boolean,
): CardInfo {
  const tmdb = useTmdb();
  const omdb = useOmdb();
  const card = useQuery(
    cardOptions(seen ? tmdb : null, omdb, item.media, item.tmdb),
  );
  const top = useQuery(topOptions(seen ? tmdb : null, item.media));
  const place = (top.data?.indexOf(item.tmdb) ?? -1) + 1;
  const brief = card.data?.brief;
  return {
    rating: card.isPending ? null : scoreOf(item, card.data),
    country: brief?.country ?? '',
    ended: brief?.ended,
    award: card.data?.omdb?.award ?? null,
    top: place || null,
    genres: brief?.genres ?? NONE,
    runtime: brief?.runtime ?? 0,
    seasons: brief?.seasons ?? 0,
    episodes: brief?.episodes ?? 0,
  };
}
