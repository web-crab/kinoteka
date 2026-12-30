import type { Card } from './card';
import { dayOf } from './schedule';
import { plural } from './titleMeta';

// Окно человека: строка рождения и порядок работ.

/** «1961-07-30» → «30.07.1961». UTC: день без времени, иначе западнее Гринвича он на день раньше. */
const text = (iso: string) =>
  new Date(iso).toLocaleDateString('ru', { timeZone: 'UTC' });

/** Даты рождения и смерти и возраст — порознь: окно пишет возраст приглушённо. */
export interface Born {
  dates: string;
  age: string;
}

/**
 * «30.07.1961» и «65 лет»; у умершего — «08.02.1931 — 05.03.2020» и «89 лет», без даты рождения
 * «умер 05.03.2020» без возраста; без обеих — пусто. Возраст — полные годы на `today` или на
 * день смерти.
 */
export function bornText(
  birthday: string,
  deathday: string,
  today: Date,
  female = false,
): Born {
  if (!birthday) {
    const died = deathday
      ? `${female ? 'умерла' : 'умер'} ${text(deathday)}`
      : '';
    return { dates: died, age: '' };
  }
  const end = deathday || dayOf(today);
  // «07-30»: был ли в последний год день рождения.
  const before = end.slice(5) < birthday.slice(5);
  const age = parseInt(end) - parseInt(birthday) - (before ? 1 : 0);
  const dates = deathday
    ? `${text(birthday)} — ${text(deathday)}`
    : text(birthday);
  return { dates, age: plural(age, 'год', 'года', 'лет') };
}

/**
 * Карточки работ (`useCards`), копия в выбранном порядке. «Лучшие»: сначала лучшая оценка
 * IMDb (карточки, из памяти); чего в памяти нет — после них, новые первыми; `minor` (id
 * работ, где человек мелькнул) — после всех, в том же порядке. «Новые»: новые первыми,
 * работы одного года в порядке TMDB. Без года — ещё не вышедшее: оно новее всех. Сортировка
 * устойчивая.
 */
export function sortWorks(
  works: readonly Card[],
  order: 'best' | 'new',
  minor: readonly string[],
): Card[] {
  const last = new Set(minor);
  const byYear = (a: Card, b: Card) =>
    (b.item.year || '9999').localeCompare(a.item.year || '9999');
  return [...works].sort(
    order === 'best'
      ? (a, b) =>
          Number(last.has(a.item.id)) - Number(last.has(b.item.id)) ||
          (b.rating ?? -1) - (a.rating ?? -1) ||
          byYear(a, b)
      : byYear,
  );
}
