import { agoText } from './ago';
import { cardWith, type Card } from './card';
import { listedAt } from './filters';
import { withRefine, type ListSearch } from './place';
import { refineCards } from './refine';
import type { Kind, Status } from './types';

/** Полка главной: ряд карточек под названием. */
export interface Shelf {
  /** Свой у каждой полки страницы: `short`, `top`. */
  key: string;
  /** «Давно ждут». */
  name: string;
  cards: readonly Card[];
  /** Список, из которого собрана полка: туда ведёт название. */
  to?: ListTo;
}

/** Список по статусу или топ: адрес, как его пишет ссылка роутера. */
type ListTo =
  | { to: '/$status'; params: { status: Status }; search: ListSearch }
  | { to: '/top'; search: ListSearch };

/** Главная: карусель (новое, затем случайные записи) и полки под ней. */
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
/** Сколько слайдов в карусели. */
const SLIDES = ROW.length;
/** Из скольких лучших каждого типа полка берёт сегодняшние. */
const BEST = 20;
/** Сколько записей в «Недавних». */
const LATEST = 5;
/** Список короче не показывается: ни полкой, ни каруселью. */
const SHELF_MIN = 3;
/** Сколько записей в «Давно ждут». */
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
  to: '/$status',
  params: { status: 'later' },
  search: {},
} satisfies ListTo;
/** Туда ведёт «До двух часов». */
const SHORT_LATER: ListTo = {
  ...LATER,
  search: withRefine({}, SHORT, 'score'),
};

/** Туда ведёт «Из топ-250»: на полке своих записей нет, и топ открывается без виденного. */
const UNSEEN_TOP: ListTo = { to: '/top', search: { unseen: true } };

/**
 * Главная по порядку: карусель — сперва новое из «Ждётся» (`fresh`, из любых списков, в его
 * порядке), дальше случайные записи «Напотом» (чего нет по типу — из топ-250), затем готовые
 * ответы на «что посмотреть» из «Напотом» (`later`, карточки в порядке списка) и общего топ-250
 * без записей каталога (`unseen`, в порядке топа).
 * Карусель и каждый ряд — `ROW` по типам, первые каждого типа в порядке списка; запись
 * стоит на странице один раз, пока в её списке есть другие. Без подбора по типам — две
 * полки по дате: «Недавние» — список как есть, пять положенных в «Напотом» последними;
 * «Давно ждут» — до пяти самых старых из тех, что лежат там две недели и дольше, старые
 * первыми. Тегов среди полок нет: они в колонке.
 * Каждый слайд говорит, почему он здесь (`why`): новость, своя запись или совет из топа.
 * С новым карусель есть, даже когда остального меньше трёх.
 * «До двух часов» и топ-250 — каждый день другие: случайные из `BEST` лучших каждого типа.
 * `chance` — место записи в случайном порядке по её id, одно, пока страница открыта;
 * `daily` — такое же, но одно на весь день.
 */
export function shelves(from: {
  /** В порядке списка (`visibleItems`): по `listedAt`, новые первыми. */
  later: readonly Card[];
  unseen: readonly Card[];
  fresh?: readonly Card[];
  /** Сейчас: от него считаются две недели «Давно ждут». */
  now: Date;
  chance(id: string): number;
  daily(id: string): number;
}): HomePage {
  const { chance, daily, now } = from;
  const shown = new Set<string>();
  // Записи без даты полкам по дате не нужны.
  const listed = from.later.filter((c) => listedAt(c.item));

  /** Записи, которых на странице ещё нет. */
  const unshown = (all: readonly Card[]) =>
    all.filter((c) => !shown.has(c.item.id));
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
    const fresh = unshown(all);
    const cards = ROW.map((kind) => take(fresh, [kind])).map(
      (card) => card ?? take(fresh, INSTEAD) ?? take(all, INSTEAD),
    );
    return cards.filter((c) => c !== undefined);
  };
  /**
   * «Давно ждут»: самые старые, сперва записи, которых на странице ещё нет; стоят по
   * давности, у каждой её срок.
   */
  const waiting = (): Card[] => {
    const long = listed
      .filter((c) => now.getTime() - Date.parse(listedAt(c.item)) >= LONG)
      .reverse();
    const picked = [...new Set([...unshown(long), ...long])].slice(0, LONGEST);
    return long
      .filter((c) => picked.includes(c))
      .map((c) => cardWith(c, { ago: agoText(listedAt(c.item), now) }));
  };
  /** Полка из готового ряда. */
  const shelf = (
    key: string,
    name: string,
    cards: readonly Card[],
    to?: ListTo,
  ): Shelf[] => {
    if (cards.length < SHELF_MIN) return [];
    for (const c of cards) shown.add(c.item.id);
    return [{ key, name, cards, to }];
  };

  const best = byScore(from.later);
  const byChance = (cards: readonly Card[], place = chance) =>
    [...cards].sort((a, b) => place(a.item.id) - place(b.item.id));
  /** Сегодняшний ряд из списка, где лучшие первыми. */
  const ofDay = (cards: readonly Card[]) =>
    row(
      byChance(
        INSTEAD.flatMap((kind) =>
          cards.filter((c) => c.item.kind === kind).slice(0, BEST),
        ),
        daily,
      ),
    );
  // В порядке страницы: каждый берёт записи раньше тех, кто ниже.
  const pool = [...byChance(from.later), ...byChance(from.unseen)];
  const fresh = (from.fresh ?? []).slice(0, SLIDES);
  const led = new Set(fresh.map((c) => c.item.id));
  const random =
    !fresh.length && pool.length < SHELF_MIN
      ? []
      : row(pool.filter((c) => !led.has(c.item.id)));
  const own = new Set(from.later);
  const carousel = [
    ...fresh.map((c) => cardWith(c, { why: 'Вы ждали' })),
    ...random.map((c) =>
      cardWith(c, { why: own.has(c) ? 'Вы хотели посмотреть' : 'Из топ-250' }),
    ),
  ].slice(0, SLIDES);
  for (const c of carousel) shown.add(c.item.id);
  const list = [
    ...shelf('latest', 'Недавние', listed.slice(0, LATEST), LATER),
    ...shelf(
      'short',
      'До двух часов',
      ofDay(refineCards(best, SHORT, 'all')),
      SHORT_LATER,
    ),
    ...shelf('waiting', 'Давно ждут', waiting()),
    ...shelf('top', 'Из топ-250', ofDay(from.unseen), UNSEEN_TOP),
  ];
  return { carousel, shelves: list };
}
