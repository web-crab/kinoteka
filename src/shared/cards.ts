import { useCatalog } from '../app/context';
import { toCard, type Card } from './domain/card';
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

interface Options {
  /** Топ, по которому нумеруются карточки; без него — место каждой в топе её типа. */
  top?: KindFilter;
  /** На карточке — список записи в каталоге; null — её там нет. */
  status?: boolean;
}

/**
 * Собирает карточку записи (`toCard`) из памяти и каталога на экране. У записи под слежкой с
 * неувиденной новостью — она (`news`); файла «Ждётся» карточки не ждут.
 */
function useCardOf({ top, status = false }: Options): (item: Item) => Card {
  const { memory } = useMemory();
  const { catalog } = useCatalog();
  const freshNews = useFreshNews();
  return (item) => {
    const card = toCard(item, memory, {
      top,
      status: status ? (itemOf(catalog, item.id)?.status ?? null) : undefined,
    });
    const news = freshNews(item.id);
    // Без новости — та же карточка: новую React нарисовал бы заново.
    if (!news) return card;
    // «Сегодня» — внутри: снаружи React Compiler бросает помнить весь список.
    return { ...card, news: newsText(news, true, dayOf(new Date())) };
  };
}

const PLAIN: Options = {};

/** Любой список записей карточками, сразу. */
export function useCards(
  items: readonly Item[],
  options: Options = PLAIN,
): Cards {
  const { settled } = useMemory();
  const cardOf = useCardOf(options);
  return { cards: items.map(cardOf), ready: settled };
}

/** Карточка записи, чья страница открыта; null — записи нет. */
export function useTitleCard(item: Item | undefined): Card | null {
  const { memory } = useMemory();
  return item ? toCard(item, memory) : null;
}

/**
 * 250 лучших типа или всех, из памяти: записи по местам и карточка записи, с её местом здесь
 * и списком. Карточку собирают, когда рисуют: на экране их полтора десятка. `missing` — памяти
 * нет: месячной сборки ещё не было, или нет токена GitHub.
 */
export function useTop(kind: KindFilter): {
  items: readonly Item[];
  cardOf(item: Item): Card;
  missing: boolean;
} {
  const { memory, settled } = useMemory();
  return {
    items: memory?.tops[kind] ?? NO_ITEMS,
    cardOf: useCardOf({ top: kind, status: true }),
    missing: settled && !memory,
  };
}
