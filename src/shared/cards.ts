import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { toCard, withEmmy, withNews, type Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { dayOf } from './domain/schedule';
import type { Item, KindFilter, Media } from './domain/types';
import type { Award } from './domain/awards';
import { newsText } from './follow/text';
import { useFreshNews } from './following';
import type { OmdbClient } from './omdb/client';
import { omdbAward } from './omdb/map';
import { useMemory } from './memory/queries';
import { useOmdb } from './sources';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

/** Ответ OMDb для карточки; `failed` (неверный ключ, дневной предел) — спросить через час. */
interface OmdbAnswer {
  /** «Эмми» сериала; null — их нет или OMDb не знает записи. */
  award: Award | null;
  failed?: true;
}

/**
 * Ответ OMDb про «Эмми» сериала — единственное, чего нет в памяти. Спрашивает только видимая
 * карточка; бесплатный ключ OMDb даёт 1000 запросов в день.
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

/** Undefined — OMDb ещё не ответил. Без ключа, номера или сети — null. */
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
  /** Память прочитана или её нет: порядок по оценке уже не изменится. */
  ready: boolean;
}

/**
 * Любой список записей карточками (`toCard`), сразу. `status` — на карточке список из каталога,
 * null у записи не из него; `top` — места в этом топе, а не в топе типа каждой. У записи под
 * слежкой с неувиденной новостью — она (`news`); файла «Ждётся» карточки не ждут.
 */
export function useCards(
  items: readonly Item[],
  { top, status = false }: { top?: KindFilter; status?: boolean } = {},
): Cards {
  const { memory, settled } = useMemory();
  const { catalog } = useCatalog();
  const freshNews = useFreshNews();
  const today = dayOf(new Date());
  const cards = items.map((item) => {
    const card = toCard(item, memory, {
      top,
      status: status ? (itemOf(catalog, item.id)?.status ?? null) : undefined,
    });
    const news = freshNews(item.id);
    return withNews(card, news && newsText(news, true, today));
  });
  return { cards, ready: settled };
}

/** Карточка с «Эмми» сериала: её единственный запрос, только пока она видна (`seen`). */
export function useEmmy(card: Card, seen: boolean): Card {
  return withEmmy(card, useEmmyOf(card.item.media, card.imdb, seen));
}

/** Карточка записи, открытой в окне, «Эмми» спрашиваются сразу; null без записи. */
export function useTitleCard(item: Item | undefined): Card | null {
  const { memory } = useMemory();
  const card = item ? toCard(item, memory) : null;
  const emmy = useEmmyOf(item?.media ?? 'movie', card?.imdb ?? '', true);
  return card && withEmmy(card, emmy);
}

/**
 * 250 лучших одного типа или всех — из памяти, карточками с номерами этого топа, свои записи со
 * списками. `pending` — память ещё читается; `missing` — её нет (месячная сборка не шла или нет
 * токена GitHub).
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
