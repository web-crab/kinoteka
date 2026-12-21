import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useCfg } from '../app/context';
import { useCards, useTitleCard } from './cards';
import type { Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { unseenWorks } from './domain/person';
import { comingEpisodes, dayOf } from './domain/schedule';
import { similarOf, similarOwned, similarPool } from './domain/similar';
import type { Item, Kind, Media } from './domain/types';
import { useOwnedAt } from './owned';
import { useTmdb } from './sources';
import type { Episode, TitleWindow } from './tmdb/window';
import {
  personOptions,
  titleOptions,
  useTitleWindow,
} from './tmdb/windowQueries';

const NO_STILLS: readonly string[] = [];
const NO_ITEMS: readonly Item[] = [];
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
   * «Похожее»: once the memory is read, at once in its order, the best first — all of
   * them, the window shows ten at a time; without the catalog's titles of when TMDB
   * answered.
   */
  similar: readonly Card[];
  /** «Уже в кинотеке»: the similar titles the catalog had then, with their lists. */
  similarMine: readonly Card[];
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
  const similarMine = useCards(
    data ? similarOwned(data.similar, data.parts, owned) : NO_ITEMS,
    { status: true },
  ).cards;
  return {
    mine,
    base,
    card,
    data,
    noKey,
    error: details.isError ? details.error.message : null,
    parts,
    similar: pool.ready ? similarOf(pool.cards) : [],
    similarMine,
    coming: data?.episodes.length
      ? comingEpisodes(data.episodes, dayOf(new Date()))
      : NO_EPISODES,
  };
}

/** «Того же режиссёра»: the director and the cards of the works not seen. */
export interface After {
  director: string;
  works: readonly Card[];
}

/**
 * «Что после», for a film of «Топчик»: its first director's other films the user has not
 * seen, from the director's filmography (not TMDB's advice), IMDb's best first, up to `max`.
 * The director's window is asked only then; null for any other title, and till it comes.
 */
export function useAfter(
  mine: Item | undefined,
  data: TitleWindow | undefined,
  max: number,
): After | null {
  const tmdb = useTmdb();
  const director =
    mine?.status === 'liked' && data?.crewRole === 'Режиссёр'
      ? data.crew[0]
      : undefined;
  const person = useQuery(
    personOptions(director ? tmdb : null, director?.id ?? 0),
  ).data;
  const works =
    person?.tabs.find((t) => t.key === 'Directing')?.works ?? NO_ITEMS;
  const { cards, ready } = useCards(works, { status: true });
  if (!director || !mine || !ready) return null;
  const unseen = unseenWorks(cards, mine.id, max);
  return unseen.length ? { director: director.name, works: unseen } : null;
}

/** What the frame viewer shows of a title: TMDB's answer alone, no cards. */
export function useViewer(
  media: Media,
  id: number,
): { stills: readonly string[]; trailer: string } {
  const data = useTitleWindow(media, id).data;
  return { stills: data?.stills ?? NO_STILLS, trailer: data?.trailer ?? '' };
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
