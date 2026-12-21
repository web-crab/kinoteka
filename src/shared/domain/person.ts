import type { Card } from './card';
import { plural } from './titleMeta';

// A person's window: the birth line and the order of the works.

export const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const DATE = /^(\d{4})-(\d{2})-(\d{2})/;

const dateOf = (s: string) => {
  const m = DATE.exec(s);
  return m ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) } : null;
};

/**
 * «30 июля 1961, 65 лет»; a person who died: «8 февраля 1931 — 5 марта 2020, умер в 89
 * лет», «умер 5 марта 2020» without the birthday; '' with neither. The age counts whole
 * years by `today`, or by the day of death.
 */
export function bornText(
  birthday: string,
  deathday: string,
  today: Date,
  female = false,
): string {
  const born = dateOf(birthday);
  const died = dateOf(deathday);
  const text = (x: { y: number; mo: number; d: number }) =>
    `${x.d} ${MONTHS[x.mo - 1]} ${x.y}`;
  const verb = female ? 'умерла' : 'умер';
  if (!born) return died ? `${verb} ${text(died)}` : '';
  const end = died ?? {
    y: today.getFullYear(),
    mo: today.getMonth() + 1,
    d: today.getDate(),
  };
  const before = end.mo < born.mo || (end.mo === born.mo && end.d < born.d);
  const age = end.y - born.y - (before ? 1 : 0);
  const years = plural(age, 'год', 'года', 'лет');
  return died
    ? `${text(born)} — ${text(died)}, ${verb} в ${years}`
    : `${text(born)}, ${years}`;
}

/**
 * The works' cards (`useCards`), a copy in the chosen order. Best: IMDb's best score first
 * (the card's, from the memory); what the memory does not hold after, the newest first.
 * New: the newest first, a year's works in TMDB's order. The sort is stable.
 */
export function sortWorks(
  works: readonly Card[],
  order: 'best' | 'new',
): Card[] {
  const byYear = (a: Card, b: Card) =>
    (b.item.year || '0').localeCompare(a.item.year || '0');
  return [...works].sort(
    order === 'best'
      ? (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || byYear(a, b)
      : byYear,
  );
}

/** How many works «Известен по» names. */
const KNOWN_FOR = 3;

/**
 * «Известен по»: the three works IMDb scores best among the cards of the person's own
 * profession (`useCards`), TMDB's order on a tie. A work the memory does not hold is not
 * named: there is nothing to tell it is among the best.
 */
export function knownFor(works: readonly Card[]): Card[] {
  return sortWorks(
    works.filter((c) => typeof c.rating === 'number'),
    'best',
  ).slice(0, KNOWN_FOR);
}

/**
 * «Что после»: the works of a title's director the user has not seen — not in the catalog,
 * or kept for later — IMDb's best first, the open title left out; a row of cards at most.
 */
export function unseenWorks(
  works: readonly Card[],
  openId: string,
  max = 5,
): Card[] {
  return sortWorks(
    works.filter(
      (c) =>
        c.item.id !== openId &&
        (c.status === null || c.status === undefined || c.status === 'later'),
    ),
    'best',
  ).slice(0, max);
}
