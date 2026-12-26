import { plural } from './titleMeta';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Сколько прошло с даты, словами: «2 недели назад», от месяца — «5 месяцев назад», от года —
 * «2 года назад»; один без числа: «год назад». Только целые: год и одиннадцать месяцев — это
 * «год назад». Месяцы и годы — по календарю устройства. Меньше недели или даты нет — ''.
 */
export function agoText(from: string, now: Date): string {
  const then = new Date(from);
  const weeks = Math.floor((now.getTime() - then.getTime()) / WEEK);
  // Сюда же попадает запись без даты: weeks — NaN.
  if (!(weeks >= 1)) return '';
  const months =
    (now.getFullYear() - then.getFullYear()) * 12 +
    now.getMonth() -
    then.getMonth() -
    (now.getDate() < then.getDate() ? 1 : 0);
  const years = Math.floor(months / 12);
  const text = years
    ? plural(years, 'год', 'года', 'лет')
    : months > 0
      ? plural(months, 'месяц', 'месяца', 'месяцев')
      : plural(weeks, 'неделю', 'недели', 'недель');
  return `${text.replace(/^1 /, '')} назад`;
}
