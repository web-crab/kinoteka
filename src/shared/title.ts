import { useState } from 'react';
import { useCatalog, useCfg } from '../app/context';
import { useCards, useTitleCard } from './cards';
import type { Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { similarOf, similarPool } from './domain/similar';
import type { Item, Media } from './domain/types';
import { useOwnedAt } from './owned';
import type { TitleWindow } from './tmdb/window';
import { useTitleWindow } from './tmdb/windowQueries';

const NO_STILLS: readonly string[] = [];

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
  };
}

/** A title's frames, for the frame viewer: TMDB's answer alone, no cards. */
export function useStills(media: Media, id: number): readonly string[] {
  return useTitleWindow(media, id).data?.stills ?? NO_STILLS;
}
