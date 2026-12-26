import { agoText } from './ago';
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
  /** «Давно ждут»: когда положили каждую из `cards`, по порядку: «2 года назад». */
  ages?: readonly string[];
  /** Список, из которого собрана полка: туда ведёт название. */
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
/** Сколько записей в «Давно ждут»; меньше — полки нет. */
const LONGEST = 5;
/** Сколько запись лежит в «Напотом», чтобы попасть в «Давно ждут»: две недели. */
const LONG = 14 * 24 * 60 * 60 * 1000;

/** По оценке IMDb, без оценки — в конце; равные остаются как пришли. */
const byScore = (cards: readonly Card[]): Card[] =>
  [...cards].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));

/** Выбор чипа «До 2 ч»: подходят фильмы и мультфильмы. */
const SHORT = { len: 'short' };
/** Всё «Напотом»: сначала изменённые последними, туда ведут «Недавние». */
const LATER = {
  view: { st: 'later', kd: 'all' },
  searching: false,
  q: '',
} as const;
/** Туда ведёт «До двух часов». */
const SHORT_LATER = withRefine(LATER, SHORT, 'score');

/**
 * Главная по порядку: карусель — случайные записи «Напотом» (чего нет по типу — из
 * топ-250), затем готовые ответы на «что посмотреть» из «Напотом» (`later`, карточки в
 * порядке списка) и общего топ-250 без записей каталога (`unseen`, в порядке топа).
 * Карусель и каждый ряд — `ROW` по типам, первые каждого типа в порядке списка; запись
 * стоит на странице один раз, пока в её списке есть другие. Без подбора по типам — две
 * полки по дате: «Недавние» — список как есть, пять положенных в «Напотом» последними;
 * «Давно ждут» — пять самых старых из тех, что лежат там две недели и дольше, старые
 * первыми. Тегов среди полок нет: они в колонке.
 * `chance` — место записи в случайном порядке по её id, одно, пока страница открыта.
 */
export function shelves(from: {
  /** В порядке списка (`visibleItems`): по `listedAt`, новые первыми. */
  later: readonly Card[];
  unseen: readonly Card[];
  /** Сейчас: от него считаются две недели «Давно ждут». */
  now: Date;
  chance(id: string): number;
}): HomePage {
  const { chance, now } = from;
  const shown = new Set<string>();
  // Записи без даты полкам по дате не нужны.
  const listed = from.later.filter((c) => listedAt(c.item));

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
  /** Пять самых старых: сперва записи, которых на странице ещё нет; стоят по давности. */
  const oldest = (all: readonly Card[]): Card[] => {
    const isShown = (c: Card) => shown.has(c.item.id);
    const picked = new Set(
      [...all.filter((c) => !isShown(c)), ...all.filter(isShown)].slice(
        0,
        LONGEST,
      ),
    );
    return all.filter((c) => picked.has(c));
  };
  const shelf = (
    key: string,
    name: string,
    all: readonly Card[],
    to?: CatalogPlace,
    cards = row(all),
  ): Shelf[] => {
    if (all.length < SHELF_MIN) return [];
    for (const c of cards) shown.add(c.item.id);
    return [{ key, name, cards, to }];
  };

  const long = listed
    .filter((c) => now.getTime() - Date.parse(listedAt(c.item)) >= LONG)
    .reverse();
  const best = byScore(from.later);
  const byChance = (cards: readonly Card[]) =>
    [...cards].sort((a, b) => chance(a.item.id) - chance(b.item.id));
  // В порядке страницы: каждый берёт записи раньше тех, кто ниже.
  const pool = [...byChance(from.later), ...byChance(from.unseen)];
  const carousel = pool.length < SHELF_MIN ? [] : row(pool);
  for (const c of carousel) shown.add(c.item.id);
  const list = [
    ...shelf('latest', 'Недавние', listed, LATER, listed.slice(0, LATEST)),
    ...shelf(
      'short',
      'До двух часов',
      refineCards(best, SHORT, 'all'),
      SHORT_LATER,
    ),
    ...(long.length < LONGEST
      ? []
      : shelf('waiting', 'Давно ждут', long, undefined, oldest(long)).map(
          (s) => ({
            ...s,
            ages: s.cards.map((c) => agoText(listedAt(c.item), now)),
          }),
        )),
    ...shelf('top', 'Из топ-250', from.unseen),
  ];
  return { carousel, shelves: list };
}
