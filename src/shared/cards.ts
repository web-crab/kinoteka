import { useCatalog } from '../app/context';
import { toCard, withNews, type Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { dayOf } from './domain/schedule';
import type { Item, KindFilter } from './domain/types';
import { newsText } from './follow/text';
import { useFreshNews } from './following';
import { useMemory } from './memory/queries';

const NO_ITEMS: readonly Item[] = [];

export interface Cards {
  cards: readonly Card[];
  /** Память прочитана, или её нет: порядок по оценке уже не изменится. */
  ready: boolean;
}

/**
 * Любой список записей карточками (`toCard`), сразу. `status` — у каждой карточки её список в
 * каталоге, null — её там нет; `top` — места в этом топе, а не в топе типа самой записи. У
 * записи под слежкой с неувиденной новостью — она (`news`); файла «Ждётся» карточки не ждут.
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

/** Карточка записи, чья страница открыта; null — записи нет. */
export function useTitleCard(item: Item | undefined): Card | null {
  const { memory } = useMemory();
  return item ? toCard(item, memory) : null;
}

/**
 * 250 лучших типа или всех, из памяти, карточками с номером в этом топе, свои записи — со своими
 * списками. `missing` — памяти нет: месячной сборки ещё не было, или нет токена GitHub.
 */
export function useTop(kind: KindFilter): {
  cards: readonly Card[];
  missing: boolean;
} {
  const { memory, settled } = useMemory();
  const { cards } = useCards(memory?.tops[kind] ?? NO_ITEMS, {
    top: kind,
    status: true,
  });
  return { cards, missing: settled && !memory };
}
