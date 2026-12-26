import type { Card } from './card';
import { listedAt } from './filters';
import { withRefine, type CatalogPlace } from './place';
import { refineCards } from './refine';
import type { Kind } from './types';

/** Полка главной: ряд карточек под названием. */
export interface Shelf {
  /** Свой у каждой полки страницы: `short`, `top`. */
  key: string;
  /** «Давно ждут». */
  name: string;
  cards: readonly Card[];
  /** Список, куда ведёт название: записи полки в её порядке. */
  to?: CatalogPlace;
}

/** Главная: карусель случайных записей и полки под ней. */
export interface HomePage {
  carousel: readonly Card[];
  shelves: Shelf[];
}

/** Ряд: два фильма, сериал, мультфильм и мультсериал. */
const ROW: readonly Kind[] = [
  'film',
  'film',
  'series',
  'cartoon',
  'animseries',
];
/** Кто занимает место типа, которого в списке нет: первый, у кого есть запись. */
const INSTEAD: readonly Kind[] = ['film', 'series', 'cartoon', 'animseries'];
/** Сколько записей в «Недавних». */
const LATEST = 5;
/** Список короче не показывается: ни полкой, ни каруселью. */
const SHELF_MIN = 3;

/** По оценке IMDb, без оценки — в конце; равные остаются как пришли. */
const byScore = (cards: readonly Card[]): Card[] =>
  [...cards].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));

/** Выбор чипа «До 2 ч»: подходят фильмы и мультфильмы. */
const SHORT = { len: 'short' };
/** Всё «Напотом»: сначала изменённые последними, там ведёт полка недавних. */
const LATER = {
  view: { st: 'later', kd: 'all' },
  searching: false,
  q: '',
} as const;
/** Место полки коротких: всё «Напотом» с этим чипом, сначала лучшие. */
const SHORT_LATER = withRefine(LATER, SHORT, 'score');

/**
 * Главная по порядку: карусель — случайные записи «Напотом» (чего нет по типу — из
 * топ-250), затем готовые ответы на «что посмотреть» из «Напотом» (`later`, карточки в
 * порядке списка) и общего топ-250 без записей каталога (`unseen`, в порядке топа).
 * Карусель и каждый ряд — `ROW` по типам, первые каждого типа в порядке списка; запись
 * стоит на странице один раз, пока в её списке есть другие. Только «Недавние» — список
 * как есть: пять положенных в «Напотом» последними. Тегов среди полок нет: они в колонке.
 * `chance` — место записи в случайном порядке по её id, одно, пока страница открыта.
 */
export function shelves(from: {
  later: readonly Card[];
  unseen: readonly Card[];
  chance(id: string): number;
}): HomePage {
  const { chance } = from;
  const shown = new Set<string>();
  // Когда запись положили в «Напотом»: порядок «Недавние» списка идёт по тому же.
  const since = (c: Card) => listedAt(c.item);
  const dated = from.later
    .filter((c) => since(c))
    .sort((a, b) => since(a).localeCompare(since(b)));

  /** Ряд из списка: сперва записи, которых на странице ещё нет, кончились — остальные. */
  const row = (all: readonly Card[]): Card[] => {
    const taken = new Set<Card>();
    const take = (pool: readonly Card[], kinds: readonly Kind[]) => {
      for (const kind of kinds) {
        const card = pool.find((c) => c.item.kind === kind && !taken.has(c));
        if (card) {
          taken.add(card);
          return card;
        }
      }
      return undefined;
    };
    const fresh = all.filter((c) => !shown.has(c.item.id));
    const cards = ROW.map((kind) => take(fresh, [kind])).map(
      (card) => card ?? take(fresh, INSTEAD) ?? take(all, INSTEAD),
    );
    return cards.filter((c) => c !== undefined);
  };
  const shelf = (
    key: string,
    name: string,
    all: readonly Card[],
    to?: Shelf['to'],
  ): Shelf[] => {
    if (all.length < SHELF_MIN) return [];
    const cards = row(all);
    for (const c of cards) shown.add(c.item.id);
    return [{ key, name, cards, to }];
  };

  const best = byScore(from.later);
  const byChance = (cards: readonly Card[]) =>
    [...cards].sort((a, b) => chance(a.item.id) - chance(b.item.id));
  // В порядке страницы: каждый берёт записи раньше тех, кто ниже.
  const pool = [...byChance(from.later), ...byChance(from.unseen)];
  const carousel = pool.length < SHELF_MIN ? [] : row(pool);
  for (const c of carousel) shown.add(c.item.id);
  const latest = dated.length < SHELF_MIN ? [] : dated.slice(-LATEST).reverse();
  for (const c of latest) shown.add(c.item.id);
  const list = [
    ...(latest.length
      ? [{ key: 'latest', name: 'Недавние', cards: latest, to: LATER }]
      : []),
    ...shelf(
      'short',
      'До двух часов',
      refineCards(best, SHORT, 'all'),
      SHORT_LATER,
    ),
    ...shelf('waiting', 'Давно ждут', dated),
    ...shelf('top', 'Из топ-250', from.unseen),
  ];
  return { carousel, shelves: list };
}
