import type { Card } from './card';
import { tagLabel } from './filters';
import type { CatalogPlace } from './place';
import type { Kind } from './types';

/** Полка главной: ряд карточек под названием. */
export interface Shelf {
  /** Свой у каждой полки страницы: `short`, `tag:вдвоём`. */
  key: string;
  /** «Давно ждут»; у полки тега — тег, как он показан. */
  name: string;
  /** Сколько записей подходит — там, где название ведёт ко всем. */
  count?: number;
  cards: readonly Card[];
  /** Список, откуда записи: «Напотом» или список тега. */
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
/** Сколько записей в «Последнем». */
const LATEST = 5;
/** Список короче не показывается: ни полкой, ни каруселью. */
const SHELF_MIN = 3;
/** Больше полок тегов не бывает: берутся самые полные. */
const TAG_SHELVES = 3;
/** Короткий фильм, в минутах: «до 1 ч 40», как у чипа длины в `refine.ts`. */
const SHORT = 100;

/** По оценке IMDb, без оценки — в конце; равные остаются как пришли. */
const byScore = (cards: readonly Card[]): Card[] =>
  [...cards].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));

/** «Напотом»; с тегом — список тега поверх него. */
const later = (tag?: string): CatalogPlace => ({
  view: { st: 'later', kd: 'all' },
  searching: false,
  q: '',
  ...(tag !== undefined && { tag }),
});

/**
 * Главная по порядку: карусель — случайные записи «Напотом» (чего нет по типу — из
 * топ-250), затем готовые ответы на «что посмотреть» из «Напотом» (`later`, карточки в
 * порядке списка) и общего топ-250 без записей каталога (`unseen`, в порядке топа).
 * Карусель и каждый ряд — `ROW` по типам, первые каждого типа в порядке списка; запись
 * стоит на странице один раз, пока в её списке есть другие. Только «Последнее» — список
 * как есть: пять добавленных последними. `minutes` — длина фильма, 0 — неизвестна;
 * `chance` — место записи в случайном порядке по её id, одно, пока страница открыта.
 */
export function shelves(from: {
  later: readonly Card[];
  unseen: readonly Card[];
  minutes(card: Card): number;
  chance(id: string): number;
}): HomePage {
  const { minutes, chance } = from;
  const shown = new Set<string>();
  const added = (c: Card) => c.item.added ?? '';
  const dated = from.later
    .filter((c) => added(c))
    .sort((a, b) => added(a).localeCompare(added(b)));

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
    return [{ key, name, cards, to, ...(to && { count: all.length }) }];
  };

  const best = byScore(from.later);
  const tags = new Map<string, Card[]>();
  for (const c of best) {
    for (const t of c.item.tags ?? []) {
      const of = tags.get(t);
      if (of) of.push(c);
      else tags.set(t, [c]);
    }
  }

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
      ? [{ key: 'latest', name: 'Последнее', cards: latest }]
      : []),
    ...shelf(
      'short',
      'Короткие: до 1 ч 40',
      best.filter(
        (c) =>
          c.item.media === 'movie' && minutes(c) > 0 && minutes(c) <= SHORT,
      ),
      later(),
    ),
    ...shelf('waiting', 'Давно ждут', dated),
    ...[...tags]
      .filter(([, of]) => of.length >= SHELF_MIN)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, TAG_SHELVES)
      .flatMap(([tag, of]) =>
        shelf(`tag:${tag}`, tagLabel(tag), of, later(tag)),
      ),
    ...shelf('top', 'Из топ-250', from.unseen),
  ];
  return { carousel, shelves: list };
}
