import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useCfg } from '../app/context';
import { useCards, useTitleCard } from './cards';
import type { Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { comingEpisodes, dayOf } from './domain/schedule';
import { similarOf, similarPool } from './domain/similar';
import type { Item, Kind, Media } from './domain/types';
import { useOwnedAt } from './owned';
import { useTmdb } from './sources';
import type { Episode, SeasonWindow, TitleWindow } from './tmdb/window';
import {
  titleOptions,
  useSeasonWindow,
  useTitleWindow,
} from './tmdb/windowQueries';

const NO_STILLS: readonly string[] = [];
const NO_EPISODES: readonly Episode[] = [];

/** All a title's window shows, ready to draw. */
export interface Title {
  /** The catalog's record, with its list and tags; none for a title not saved. */
  mine: Item | undefined;
  /**
   * The record the window shows: the catalog's; after the basket, the one it last had (a
   * list puts the title back as it was); the card's the window was opened from, with
   * TMDB's type once it answers; TMDB's.
   */
  base: Item | undefined;
  /** What the title's card shows: score, award, top place, years, length, genres. */
  card: Card | null;
  /** TMDB's answer: none until it comes, without a key or after an error. */
  data: TitleWindow | undefined;
  noKey: boolean;
  /** TMDB's error text. */
  error: string | null;
  /** «Все части», own titles with their lists. */
  parts: readonly Card[];
  /**
   * «Похожее»: once the memory is read, at once in its order; without the catalog's titles
   * of when TMDB answered.
   */
  similar: readonly Card[];
  /** A running series: the episodes ahead today, the nearest first; [] otherwise. */
  coming: readonly Episode[];
}

/**
 * The window of a film or a series: the record, its card, TMDB's answer and the cards of
 * its blocks. `passed`: the record the card that opened the window gave.
 */
export function useTitle(media: Media, id: number, passed?: Item): Title {
  const itemId = `${media}:${id}`;
  const { catalog } = useCatalog();
  const noKey = !useCfg().tmdb;
  const details = useTitleWindow(media, id);
  const data = details.data;
  const mine = itemOf(catalog, itemId);
  const [kept, setKept] = useState(mine);
  if (mine && mine !== kept) setKept(mine);
  const fromCard = passed?.id === itemId ? passed : undefined;
  // A new record takes TMDB's type wherever it was opened from: a top's card gives its
  // top's, from IMDb's genres (21.12). Until TMDB answers, or without it, the card's.
  const typed =
    fromCard && data && fromCard.kind !== data.item.kind
      ? { ...fromCard, kind: data.item.kind }
      : fromCard;
  const base = mine ?? kept ?? typed ?? data?.item;
  const card = useTitleCard(base);
  const parts = useCards(data?.parts ?? [], { status: true }).cards;
  // The catalog's titles as they were when TMDB answered: one saved from «Похожее» stays.
  const owned = useOwnedAt(data);
  const pool = useCards(
    data
      ? similarPool(data.similar, [
          ...data.parts,
          ...[...owned].map((ownId) => ({ id: ownId })),
        ])
      : [],
    { status: true },
  );
  return {
    mine,
    base,
    card,
    data,
    noKey,
    error: details.isError ? details.error.message : null,
    parts,
    similar: pool.ready ? similarOf(pool.cards) : [],
    coming: data?.episodes.length
      ? comingEpisodes(data.episodes, dayOf(new Date()))
      : NO_EPISODES,
  };
}

/** A title's frames, for the frame viewer: TMDB's answer alone, no cards. */
/**
 * The season chosen in a series' window: its plot and regulars. null while none is chosen,
 * while it is on its way and when it did not come: the series' own stay on the screen.
 */
export function useSeason(
  id: number,
  season: number | null,
): SeasonWindow | null {
  return useSeasonWindow(id, season).data ?? null;
}

export function useStills(media: Media, id: number): readonly string[] {
  return useTitleWindow(media, id).data?.stills ?? NO_STILLS;
}

/** YouTube's id of a title's trailer; '' without one or before TMDB's answer. */
export function useTrailer(media: Media, id: number): string {
  return useTitleWindow(media, id).data?.trailer ?? '';
}

/**
 * The type a card saves its title with: TMDB's, wherever it is saved from (21.12). A top's
 * card has IMDb's (`imdbKind`): the title's window is asked, from the cache when a hover or
 * a focus has loaded it (the window then opens at once). Without TMDB or on its error, the
 * card's.
 */
export function useSavedKind(): (card: Card) => Promise<Kind> {
  const client = useQueryClient();
  const tmdb = useTmdb();
  return async ({ item, imdbKind }) => {
    if (!imdbKind || !tmdb) return item.kind;
    try {
      const answer = await client.fetchQuery(
        titleOptions(tmdb, item.media, item.tmdb),
      );
      return answer.item.kind;
    } catch {
      return item.kind;
    }
  };
}
