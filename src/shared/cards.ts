import { useCatalog } from '../app/context';
import { toCard, type Card } from './domain/card';
import { itemOf } from './domain/catalog';
import type { Catalog, Item, KindFilter } from './domain/types';
import type { Memory } from './memory/memory';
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

/** Собирает карточку записи (`toCard`) из памяти и каталога на экране. */
const maker =
  (memory: Memory | null, catalog: Catalog, { top, status = false }: Options) =>
  (item: Item): Card =>
    toCard(item, memory, {
      top,
      status: status ? (itemOf(catalog, item.id)?.status ?? null) : undefined,
    });

const PLAIN: Options = {};

/** Любой список записей карточками, сразу. */
export function useCards(
  items: readonly Item[],
  options: Options = PLAIN,
): Cards {
  const { memory, settled } = useMemory();
  const { catalog } = useCatalog();
  return { cards: items.map(maker(memory, catalog, options)), ready: settled };
}

/** Карточка записи, чья страница открыта; null — записи нет. */
export function useTitleCard(item: Item | undefined): Card | null {
  const { memory } = useMemory();
  return item ? toCard(item, memory) : null;
}

/**
 * 250 лучших типа или всех, из памяти: записи по местам и карточка записи, с её местом здесь
 * и списком. Карточку собирают, когда рисуют: на экране их полтора десятка. `pending` —
 * память ещё читается; `missing` — её нет (месячная сборка не запускалась, нет токена GitHub).
 */
export function useTop(kind: KindFilter): {
  items: readonly Item[];
  cardOf(item: Item): Card;
  pending: boolean;
  missing: boolean;
} {
  const { memory, settled } = useMemory();
  const { catalog } = useCatalog();
  const cardOf = maker(memory, catalog, { top: kind, status: true });
  return {
    items: memory?.tops[kind] ?? NO_ITEMS,
    cardOf,
    pending: !settled,
    missing: settled && !memory,
  };
}
