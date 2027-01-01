/** Слова без знаков и регистра: «Ван-Пис 2» и «Ван Пис» начинаются одинаково. */
const words = (s: string) => {
  const found = s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .match(/[\p{L}\p{N}]+/gu);
  return `${found?.join(' ') ?? ''} `;
};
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
  const all = titles.map(words);
  return titles.map((title) => {
    const [, hero = '', deed = ''] = AND.exec(title) ?? [];
    const [, series = '', own = ''] = MARK.exec(title) ?? [];
    const start = words(hero);
    const next = all
      .filter((t) => t.startsWith(start))
      .map((t) => t.slice(start.length).split(' ')[0]);
    const same = next.filter((w) => w === words(deed).split(' ')[0]);
    const rest =
      hero && new Set(next).size > 2 && same.length < 3
        ? deed
        : all.filter((t) => t.startsWith(words(series))).length > 1 &&
          own.replace(NUMBER, '');
    return rest && /\p{L}|\d{3}/u.test(rest) && rest !== 'Фильм'
      ? rest.charAt(0).toUpperCase() + rest.slice(1)
      : title;
  });
}
