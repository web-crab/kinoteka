import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { toCard, withEmmy, type Card } from './domain/card';
import { itemOf } from './domain/catalog';
import type { Item, KindFilter, Media } from './domain/types';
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

/** A series' Emmys by the IMDb id the memory keeps; nothing asked for '' or out of sight. */
function useEmmyOf(media: Media, imdb: string, seen: boolean): Award | null {
  const omdb = useOmdb();
  const answer = useQuery(
    omdbOptions(seen && imdb ? omdb : null, media, imdb),
  ).data;
  return answer?.info?.award ?? null;
}

export interface Cards {
  /** The cards in the order of the list. */
  cards: readonly Card[];
  /** The memory has been read, or there is none: an order by score will hold. */
  ready: boolean;
}

/**
 * Any list of titles (a list of the catalog, the search, a top, similar titles, a
 * filmography) as cards ready to show, all from the memory at once, asking nobody
 * (`toCard`). `status`: each card carries its list in the catalog; `top`: places in that
 * top, not in each title's type. A series' Emmys come apart, for a card in sight (`useEmmy`).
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
      status: status ? itemOf(catalog, item.id)?.status : undefined,
    }),
  );
  return { cards, ready: settled };
}

/**
 * A card with its series' Emmys: the one request of a card, to OMDb, only once it is in
 * sight (`seen`): a free key gives 1000 requests a day. A film's card asks nothing.
 */
export function useEmmy(card: Card, seen: boolean): Card {
  return withEmmy(card, useEmmyOf(card.item.media, card.imdb, seen));
}

/**
 * The card of the title a window shows, the same as its card in a list: the score, the
 * award, the place in the top of its type; a series' Emmys asked at once. Null till the
 * window has a record.
 */
export function useTitleCard(item: Item | undefined): Card | null {
  const { memory } = useMemory();
  const card = item ? toCard(item, memory) : null;
  const emmy = useEmmyOf(item?.media ?? 'movie', card?.imdb ?? '', true);
  return card && withEmmy(card, emmy);
}
