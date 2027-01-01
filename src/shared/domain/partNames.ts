import { normalize } from './filters';

/** Имя серии, номер, знак и своё имя — с большой буквы: «Миссия: невыполнима» — одно имя. */
const MARK =
  /^(.+?)(?: [\d.,+/IVX]+)*(?::|\.(?= )|\s[-–—])\s*([^\p{Ll}\s].*)$/u;
const AND = /^(.+? и )(.+)$/;
const NUMBER = /^(?:(?:эпизод|фильм|глава) )?[\d.,+]+(?:[:.]| [-–—])\s+/i;

/**
 * Имена частей одной серии без её имени: рядом они все начинались одинаково, и своё у каждой
 * обрезалось. Начало до знака уходит, если с тех же слов начинается ещё одна часть; «Герой и…» —
 * если продолжений хотя бы три: «Дэдпул и Росомаха» остаётся, «Астерикс и Обеликс» — одно имя.
 * Нет своего имени («Гадкий я 2») — название целиком. Сверено на 2325 коллекциях TMDB; редкое
 * кривое название терпим, исключений не добавляем (решение пользователя 02.01.2027).
 */
export function partNames(titles: readonly string[]): string[] {
  // Пробел в конце — граница слова: «Ван-Пис 2» начинается с «Ван Пис», а «Пилат» с «Пила» — нет.
  const words = (s: string) => `${normalize(s)} `;
  const all = titles.map(words);
  const after = (start: string) =>
    all.filter((t) => t.startsWith(start)).map((t) => t.slice(start.length));
  return titles.map((title) => {
    const [, hero = '', deed = ''] = AND.exec(title) ?? [];
    const [, series = '', own = ''] = MARK.exec(title) ?? [];
    const next = after(words(hero)).map((t) => t.split(' ')[0]);
    const [first] = words(deed).split(' ');
    const rest =
      new Set(next).size > 2 && next.filter((w) => w === first).length < 3
        ? deed
        : after(words(series)).length > 1 && own.replace(NUMBER, '');
    return rest && /\p{L}|\d{3}/u.test(rest) && rest !== 'Фильм'
      ? rest.charAt(0).toUpperCase() + rest.slice(1)
      : title;
  });
}
