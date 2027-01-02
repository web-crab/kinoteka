import { cardWith, type Card } from './card';
import { kindMatches } from './filters';
import { KIND_FILTERS } from './labels';
import { kindOf, orderOf, type ListSearch } from './place';
import {
  chipGroups,
  countKinds,
  NO_REFINE,
  refineCards,
  refineFor,
  sortCards,
  type ChipGroup,
  type Order,
  type Refine,
} from './refine';
import { plural } from './titleMeta';
import type { KindFilter } from './types';

// Окно человека: строка рождения, отбор и порядок работ.

/** «1961-07-30» → «30.07.1961». UTC: день без времени, иначе западнее Гринвича он на день раньше. */
const text = (iso: string) =>
  new Date(iso).toLocaleDateString('ru', { timeZone: 'UTC' });

/** Даты рождения и смерти и возраст — порознь: окно пишет возраст приглушённо. */
export interface Born {
  dates: string;
  age: string;
  /** День рождения сегодня; у умершего его не отмечают. */
  today?: true;
}

/**
 * «30.07.1961» и «65 лет»; у умершего — «08.02.1931 — 05.03.2020» и «89 лет», без даты рождения
 * «умер 05.03.2020» без возраста; без обеих — пусто. Возраст — полные годы на `today` или на
 * день смерти.
 */
export function bornText(
  birthday: string,
  deathday: string,
  today: string,
  female = false,
): Born {
  if (!birthday) {
    const died = deathday
      ? `${female ? 'умерла' : 'умер'} ${text(deathday)}`
      : '';
    return { dates: died, age: '' };
  }
  const end = deathday || today;
  // «07-30»: был ли в последний год день рождения.
  const before = end.slice(5) < birthday.slice(5);
  const age = parseInt(end) - parseInt(birthday) - (before ? 1 : 0);
  const dates = deathday
    ? `${text(birthday)} — ${text(deathday)}`
    : text(birthday);
  const birthdayNow = !deathday && end.slice(5) === birthday.slice(5);
  return {
    dates,
    age: plural(age, 'год', 'года', 'лет'),
    ...(birthdayNow && { today: true }),
  };
}

/** Больше серий — уже роль, каким бы длинным ни был сериал. */
export const CAMEO_EPISODES = 10;

/**
 * Человек там только мелькнул: серий не больше десяти и меньше десятой части сериала. Одна-две —
 * и в коротком сериале гость, если это не половина его. `own` 0 — фильм, где его нет в титрах.
 * `all` — серий всего; 0 — неизвестно, и это роль: до премьеры TMDB и главной пишет одну серию.
 */
export function isCameo(own: number, all: number): boolean {
  if (own <= 2) return !own || own < all / 2;
  return own <= CAMEO_EPISODES && own < all / 10;
}

/**
 * Карточки работ (`useCards`), копия в выбранном порядке. Как пришли (`recent`), они лучшие
 * вперёд: сначала лучшая оценка IMDb (карточки, из памяти); чего в памяти нет — после них, новые
 * первыми; `minor` (id документального) — после всех, в том же порядке. «По году»: новые первыми,
 * работы без года ещё не вышли и стоят впереди, работы одного года — в порядке TMDB. «Короткие» —
 * как у списков. Сортировка устойчивая.
 */
export function sortWorks(
  works: readonly Card[],
  order: Order,
  minor: readonly string[],
): readonly Card[] {
  const byYear = (a: Card, b: Card) =>
    (b.item.year || '9999').localeCompare(a.item.year || '9999');
  if (order === 'year') return [...works].sort(byYear);
  if (order !== 'recent') return sortCards(works, order);
  const last = new Set(minor);
  return [...works].sort(
    (a, b) =>
      Number(last.has(a.item.id)) - Number(last.has(b.item.id)) ||
      (b.rating ?? -1) - (a.rating ?? -1) ||
      byYear(a, b),
  );
}

/** С этого числа работ у профессии есть типы и фильтры: меньше видно и так. */
const MANY = 10;

/** Год не назван, и под названием было бы пусто, будто карточка не загрузилась. */
const dated = (card: Card): Card =>
  card.line ? card : cardWith(card, { line: 'Пока без даты' });

/** Работы профессии и то, чем их отбирают. */
export interface Filmography {
  /** Типы вкладками: «Всё» и те, что у человека есть; пусто — выбирать не из чего. */
  kinds: readonly KindFilter[];
  /** Открытый тип: из адреса, если такие работы есть. */
  kind: KindFilter;
  counts: Record<KindFilter, number>;
  refine: Refine;
  groups: readonly ChipGroup[];
  /** Что оставил выбор, по порядку. */
  cards: readonly Card[];
}

/**
 * Фильмография под выбор из адреса. Адрес держит выбор и там, где он не к месту (другая
 * профессия, мало работ): тогда он ничего не меняет. Все работы одного типа — фильтры его.
 */
export function filmography(
  works: readonly Card[],
  search: ListSearch,
  minor: readonly string[],
): Filmography {
  const many = works.length >= MANY;
  const own = KIND_FILTERS.map(([kind]) => kind).filter(
    (kind) => kind !== 'all' && works.some((c) => c.item.kind === kind),
  );
  const kinds: KindFilter[] = many && own.length > 1 ? ['all', ...own] : [];
  const asked = kindOf(search);
  const kind = kinds.includes(asked) ? asked : 'all';
  const filtersOf = own.length === 1 ? own[0]! : kind;
  const refine = many ? refineFor(search, filtersOf) : NO_REFINE;
  const cards = works.filter((c) => kindMatches(c.item, kind));
  return {
    kinds,
    kind,
    counts: countKinds(works, refine, kind),
    refine,
    groups: many ? chipGroups(cards, refine, filtersOf) : [],
    cards: sortWorks(
      refineCards(cards, refine, filtersOf),
      orderOf(search),
      minor,
    ).map(dated),
  };
}
