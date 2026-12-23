import { plural } from './titleMeta';

// The days of a running series' coming episodes.

/** An episode with its day: «2026-12-28». */
interface Dated {
  date: string;
}

/** «2026-12-22» of a moment, by the device's own calendar. */
export function dayOf(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/**
 * The episodes still ahead on `today` («2026-12-22»), today's too, the nearest first, up to
 * `max`. The window's answer may be days old: what has aired since is left out here.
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

/** «28 дек.», with the year when it is not today's: «4 янв. 2027». */
export function dayText(day: string, today: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const text = `${d} ${MONTHS[(m ?? 1) - 1]}`;
  return day.slice(0, 4) === today.slice(0, 4) ? text : `${text} ${y}`;
}

/** «сегодня», «завтра», «через 6 дней»; '' for a day gone. */
export function inDays(day: string, today: string): string {
  const days = Math.round((stamp(day) - stamp(today)) / 86_400_000);
  if (days < 0) return '';
  if (days === 0) return 'сегодня';
  if (days === 1) return 'завтра';
  return `через ${plural(days, 'день', 'дня', 'дней')}`;
}
