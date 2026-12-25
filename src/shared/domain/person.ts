import type { Card } from './card';
import { plural } from './titleMeta';

// Окно человека: строка рождения и порядок работ.

const DATE = /^(\d{4})-(\d{2})-(\d{2})/;

const dateOf = (s: string) => {
  const m = DATE.exec(s);
  return m ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) } : null;
};

/**
 * «30.07.1961 (65 лет)»; у умершего — «08.02.1931 — 05.03.2020 (89 лет)», без даты рождения
 * «умер 05.03.2020»; без обеих — ''. Возраст — полные годы на `today` или на день смерти.
 */
export function bornText(
  birthday: string,
  deathday: string,
  today: Date,
  female = false,
): string {
  const born = dateOf(birthday);
  const died = dateOf(deathday);
  const two = (n: number) => String(n).padStart(2, '0');
  const text = (x: { y: number; mo: number; d: number }) =>
    `${two(x.d)}.${two(x.mo)}.${x.y}`;
  if (!born) {
    return died ? `${female ? 'умерла' : 'умер'} ${text(died)}` : '';
  }
  const end = died ?? {
    y: today.getFullYear(),
    mo: today.getMonth() + 1,
    d: today.getDate(),
  };
  const before = end.mo < born.mo || (end.mo === born.mo && end.d < born.d);
  const age = end.y - born.y - (before ? 1 : 0);
  const years = plural(age, 'год', 'года', 'лет');
  const dates = died ? `${text(born)} — ${text(died)}` : text(born);
  return `${dates} (${years})`;
}

/**
 * Карточки работ (`useCards`), копия в выбранном порядке. «Лучшие»: сначала лучшая оценка
 * IMDb (карточки, из памяти); чего в памяти нет — после них, новые первыми. «Новые»: новые
 * первыми, работы одного года в порядке TMDB. Сортировка устойчивая.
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
