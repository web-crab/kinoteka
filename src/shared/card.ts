import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import type { Item, Kind, Media } from './domain/types';
import type { OmdbClient } from './omdb/client';
import { omdbInfo, type Award, type OmdbInfo } from './omdb/map';
import { useOmdb, useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { briefOf, type TitleBrief } from './tmdb/map';
import { topOptions } from './tmdb/queries';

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
function cardOptions(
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
function scoreOf(
  item: { rating?: number | null },
  data: CardData | undefined,
): number | null {
  return data?.omdb?.imdb ?? data?.brief.rating ?? item.rating ?? null;
}

export interface CardInfo {
  /** IMDb's score, else TMDB's; null until the card's data has come. */
  rating: number | null;
  /** The score is IMDb's, not TMDB's. */
  imdb: boolean;
  /** ISO code of the country of origin; '' while unknown. */
  country: string;
  /** A series: the year it ended, null while it runs; undefined for a film or unknown. */
  ended: string | null | undefined;
  /** The Oscar or the Emmy; null without one. */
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
 * query for the country, genres, a series' years and seasons (TMDB), the IMDb score and
 * the main award (OMDb); the top place comes from the 250 best of its type (a cartoon among
 * cartoons). The card and the title's window ask the same, so both show the same.
 */
export function useCard(
  item: Pick<Item, 'media' | 'tmdb'> & { kind?: Kind; rating?: number | null },
  seen: boolean,
): CardInfo {
  const tmdb = useTmdb();
  const omdb = useOmdb();
  const card = useQuery(
    cardOptions(seen ? tmdb : null, omdb, item.media, item.tmdb),
  );
  const top = useQuery(
    topOptions(seen && item.kind ? tmdb : null, item.kind ?? 'film'),
  );
  const place = item.kind
    ? (top.data?.findIndex((i) => i.tmdb === item.tmdb) ?? -1) + 1
    : 0;
  const brief = card.data?.brief;
  return {
    rating: card.isPending ? null : scoreOf(item, card.data),
    imdb: card.data?.omdb?.imdb != null,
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
