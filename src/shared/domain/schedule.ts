import { plural } from './titleMeta';

// Дни серий и выходов: какие впереди и как их написать.

/** Серия со своим днём: «2026-12-28». */
interface Dated {
  date: string;
}

/** «2026-12-22» момента, по календарю самого устройства. */
export function dayOf(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/**
 * Серии, которые на `today` («2026-12-22») ещё впереди, и сегодняшние тоже: ближайшие первыми,
 * не больше `max`. Ответ окна бывает не сегодняшним: вышедшее с тех пор отсеивается здесь.
 */
export function comingEpisodes<T extends Dated>(
  episodes: readonly T[],
  today: string,
  max = 6,
): T[] {
  return episodes
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, max);
}

const stamp = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1);
};

/** Сколько дней от `today` до `day`; прошедшему — меньше нуля. */
const daysTo = (day: string, today: string) =>
  Math.round((stamp(day) - stamp(today)) / 86_400_000);

const MONTHS = [
  'янв.',
  'фев.',
  'мар.',
  'апр.',
  'мая',
  'июн.',
  'июл.',
  'авг.',
  'сен.',
  'окт.',
  'ноя.',
  'дек.',
];

/** «28 дек.», год — только не этот: «4 янв. 2027». */
export function dayText(day: string, today: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const text = `${d} ${MONTHS[(m ?? 1) - 1]}`;
  return day.slice(0, 4) === today.slice(0, 4) ? text : `${text} ${y}`;
}

const LONG_MONTHS = [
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

/** Ближе этого, в днях, год понятен и без слов. */
const HALF_YEAR = 180;

/** «28 декабря»; год — только если ждать полгода и дольше: «8 июля 2027». */
export function longDay(day: string, today: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const text = `${d} ${LONG_MONTHS[(m ?? 1) - 1]}`;
  const far =
    day.slice(0, 4) !== today.slice(0, 4) && daysTo(day, today) >= HALF_YEAR;
  return far ? `${text} ${y}` : text;
}

/** «Вчера», «Сегодня», «Завтра», остальное — `longDay`. */
export function nearDay(day: string, today: string): string {
  const near = ['Вчера', 'Сегодня', 'Завтра'][daysTo(day, today) + 1];
  return near ?? longDay(day, today);
}

/** «сегодня», «завтра», «через 6 дней»; '' — день прошёл. */
export function inDays(day: string, today: string): string {
  const days = daysTo(day, today);
  if (days < 0) return '';
  if (days === 0) return 'сегодня';
  if (days === 1) return 'завтра';
  return `через ${plural(days, 'день', 'дня', 'дней')}`;
}
