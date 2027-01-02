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

/** Сколько дней от `today` до `day`; прошедшему — меньше нуля. */
const daysTo = (day: string, today: string) =>
  (Date.parse(day) - Date.parse(today)) / 86_400_000;

// Дни — даты без времени, поэтому UTC: иначе западнее Гринвича они на день раньше. Год — словом
// отдельно: стандартный пишет «2027 г.».
const writer = (month: 'short' | 'long') =>
  new Intl.DateTimeFormat('ru', { day: 'numeric', month, timeZone: 'UTC' });
const SHORT = writer('short');
const LONG = writer('long');

const yearOf = (day: string) => day.slice(0, 4);

/** «28 дек.», год — только не этот: «4 янв. 2027». */
export function dayText(day: string, today: string): string {
  const text = SHORT.format(Date.parse(day));
  return yearOf(day) === yearOf(today) ? text : `${text} ${yearOf(day)}`;
}

/** Ближе этого, в днях, год понятен и без слов. */
const HALF_YEAR = 180;

const MONTH = new Intl.DateTimeFormat('ru', { month: 'long', timeZone: 'UTC' });

/** «2027-10» → «октябрь 2027», «2027» → «2027». */
function monthText(month: string): string {
  const year = yearOf(month);
  return month.length > 4 ? `${MONTH.format(Date.parse(month))} ${year}` : year;
}

/**
 * «28 декабря»; год — только если ждать полгода и дольше: «8 июля 2027». Дня нет — сколько о нём
 * известно: «октябрь 2027», «2027», ''.
 */
export function longDay(day: string, today: string): string {
  if (day.length < 10) return monthText(day);
  const text = LONG.format(Date.parse(day));
  const far = yearOf(day) !== yearOf(today) && daysTo(day, today) >= HALF_YEAR;
  return far ? `${text} ${yearOf(day)}` : text;
}

/** «Вчера», «Сегодня», «Завтра», остальное — `longDay`. */
export function nearDay(day: string, today: string): string {
  const near = ['Вчера', 'Сегодня', 'Завтра'][daysTo(day, today) + 1];
  // «2027» — не «Завтра», даже 31 декабря.
  return (day.length === 10 && near) || longDay(day, today);
}

/** «сегодня», «завтра», «через 6 дней»; '' — день прошёл. */
export function inDays(day: string, today: string): string {
  const days = daysTo(day, today);
  if (days < 0) return '';
  if (days === 0) return 'сегодня';
  if (days === 1) return 'завтра';
  return `через ${plural(days, 'день', 'дня', 'дней')}`;
}
