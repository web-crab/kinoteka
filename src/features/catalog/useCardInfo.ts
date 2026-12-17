import { useQuery } from '@tanstack/react-query';
import { useOmdb, useTmdb } from '../../app/context';
import type { Item } from '../../shared/domain/types';
import type { Award } from '../../shared/omdb/map';
import { omdbOptions } from '../../shared/omdb/queries';
import { briefOptions, topOptions } from '../../shared/tmdb/queries';

export interface CardInfo {
  /** IMDb's score, else TMDB's; null while OMDb is still asked. */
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
  /** A series: seasons and episodes; 0 when unknown. */
  seasons: number;
  episodes: number;
}

const NONE: readonly string[] = [];

/**
 * What a card shows beyond its record, asked once the card is in sight (`seen`): the
 * country, genres, a series' years and seasons and the top place from TMDB, the IMDb
 * score and the main award from OMDb.
 * The score is IMDb's, else TMDB's (a TMDB result brings its own); with an OMDb key it
 * waits for OMDb's answer, so a TMDB score never flashes first. A mini card asks nothing.
 */
export function useCardInfo(
  item: Pick<Item, 'media' | 'tmdb' | 'rating'>,
  opts: { seen: boolean; mini?: boolean },
): CardInfo {
  const ask = opts.seen && !opts.mini;
  const tmdb = useTmdb();
  const omdb = useOmdb();
  const brief = useQuery(
    briefOptions(ask ? tmdb : null, item.media, item.tmdb),
  );
  const imdbId = brief.data?.imdb;
  const imdb = useQuery(omdbOptions(ask ? omdb : null, imdbId));
  const top = useQuery(topOptions(ask ? tmdb : null, item.media));
  const place = (top.data?.indexOf(item.tmdb) ?? -1) + 1;
  const briefDone = brief.data !== undefined || brief.isError;
  const imdbDone = !imdbId || imdb.data !== undefined || imdb.isError;
  const waiting =
    !opts.mini && tmdb !== null && omdb !== null && !(briefDone && imdbDone);
  return {
    rating: waiting
      ? null
      : (imdb.data?.imdb ?? item.rating ?? brief.data?.rating ?? null),
    country: brief.data?.country ?? '',
    ended: brief.data?.ended,
    award: imdb.data?.award ?? null,
    top: place || null,
    genres: brief.data?.genres ?? NONE,
    seasons: brief.data?.seasons ?? 0,
    episodes: brief.data?.episodes ?? 0,
  };
}
