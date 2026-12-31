const plain = (s: string) => s.toLowerCase().replaceAll('ё', 'е');
/**
 * Имя серии без номера в конце и своё имя части: «Терминатор», «Судный день». Своё — с большой
 * буквы: «Миссия: невыполнима» — одно имя.
 */
const HEAD =
  /^(.+?)(?: (?:[\d.,+]+|[IVX]+))?(?:(?::|\.(?= )| [-–—])\s*([^\p{Ll}\s].*))?$/u;
const NUMBERED = /^(?:эпизод|фильм|глава) \d+\s*[-–—:.]\s*/i;

/**
 * Имена частей одной серии без её имени: рядом они все начинались одинаково, и своё у каждой
 * обрезалось. Имя серии уходит, только если так же начинается ещё одна часть, «Гарри Поттер и…» —
 * если таких больше двух: «Дэдпул и Росомаха» остаётся. Нет ничего своего («Гадкий я 2») —
 * название целиком. Сверено на 170 сериях.
 */
export function partNames(titles: readonly string[]): string[] {
  const cut = titles.map((title) => {
    const [, head = title, own] = HEAD.exec(title) ?? [];
    return { title, head: plain(head), own };
  });
  return cut.map(({ title, head, own }) => {
    const hero = `${head.split(' и ')[0]} и `;
    const films = new Set(
      cut.map((c) => c.head).filter((h) => h.startsWith(hero)),
    );
    const shared = cut.filter((c) => `${c.head} и `.startsWith(`${head} и `));
    const rest =
      films.size > 2 && head.startsWith(hero)
        ? title.slice(hero.length)
        : shared.length > 1 && own?.replace(NUMBERED, '');
    return rest && plain(rest) !== 'фильм'
      ? rest.charAt(0).toUpperCase() + rest.slice(1)
      : title;
  });
}
