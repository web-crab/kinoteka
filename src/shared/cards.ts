import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { toCard, withEmmy, type Card } from './domain/card';
import { itemOf } from './domain/catalog';
import type { Item, KindFilter, Media } from './domain/types';
import type { Award } from './domain/awards';
import type { OmdbClient } from './omdb/client';
import { omdbAward } from './omdb/map';
import { useMemory } from './memory/queries';
import { useOmdb } from './sources';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

/** OMDb's answer for a card; `failed` (a wrong key, the daily limit): asked again in an hour. */
interface OmdbAnswer {
  /** A series' Emmys; null without them or when OMDb does not know the title. */
  award: Award | null;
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
            return { award: omdbAward(await omdb.title(imdb)) };
          } catch {
            return { award: null, failed: true };
          }
        }
      : skipToken,
    staleTime: (query) => (query.state.data?.failed ? HOUR : WEEK),
  });
}

/** Undefined: OMDb is still to answer. Without a key, a number or the network: null. */
function useEmmyOf(
  media: Media,
  imdb: string,
  seen: boolean,
): Award | null | undefined {
  const omdb = useOmdb();
  const { data, fetchStatus } = useQuery(
    omdbOptions(seen && imdb ? omdb : null, media, imdb),
  );
  if (data) return data.award;
  return omdb && imdb && fetchStatus !== 'paused' ? undefined : null;
}

const NO_ITEMS: readonly Item[] = [];

export interface Cards {
  cards: readonly Card[];
  /** The memory has been read, or there is none: an order by score will hold. */
  ready: boolean;
}

/**
 * Any list of titles as cards (`toCard`), at once. `status`: each card carries its list in
 * the catalog, null for a title not in it; `top`: places in that top, not in each title's type.
 */
export function useCards(
  items: readonly Item[],
  { top, status = false }: { top?: KindFilter; status?: boolean } = {},
): Cards {
  const { memory, settled } = useMemory();
  const { catalog } = useCatalog();
  const cards = items.map((item) =>
    toCard(item, memory, {
      top,
      status: status ? (itemOf(catalog, item.id)?.status ?? null) : undefined,
    }),
  );
  return { cards, ready: settled };
}

/** The card with its series' Emmys: a card's one request, only in sight (`seen`). */
export function useEmmy(card: Card, seen: boolean): Card {
  return withEmmy(card, useEmmyOf(card.item.media, card.imdb, seen));
}

/** The card of the title a window shows, its Emmys asked at once; null without a record. */
export function useTitleCard(item: Item | undefined): Card | null {
  const { memory } = useMemory();
  const card = item ? toCard(item, memory) : null;
  const emmy = useEmmyOf(item?.media ?? 'movie', card?.imdb ?? '', true);
  return card && withEmmy(card, emmy);
}

/**
 * The 250 best of a type or of all, from the memory, as cards numbered in this top, own
 * titles with their lists. `pending`: the memory is still being read; `missing`: there is
 * none (the monthly build has not run, or there is no GitHub token).
 */
export function useTop(kind: KindFilter): {
  cards: readonly Card[];
  pending: boolean;
  missing: boolean;
} {
  const { memory, settled } = useMemory();
  const { cards } = useCards(memory?.tops[kind] ?? NO_ITEMS, {
    top: kind,
    status: true,
  });
  return { cards, pending: !settled, missing: settled && !memory };
}
