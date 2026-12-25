export type AwardName = 'oscar' | 'emmy' | 'globe';

/** Как их зовёт сайт: без кавычек и окончаний, число стоит после: «Оскар 11». */
export const AWARD_NAMES: Record<AwardName, string> = {
  oscar: 'Оскар',
  emmy: 'Эмми',
  globe: 'Золотой глобус',
};

/** Одна премия записи: «Эмми» сериала — из OMDb, остальные — из памяти. */
export interface Award {
  name: AwardName;
  /** true — взята `count` раз; false — `count` номинаций и ни одной победы. */
  won: boolean;
  count: number;
  /** У «Глобусов», а в окне и у «Оскаров»: взятые и номинации без победы. */
  categories?: { wins: readonly string[]; noms: readonly string[] };
}

/** Все премии записи, как их считают лавры на карточке. */
export interface Awards {
  /** true — `count` побед во всех премиях; false — побед нет, `count` номинаций. */
  won: boolean;
  count: number;
  /** Что посчитано, для программы чтения с экрана: «Оскар 7, Золотой глобус 5», «номинации: Оскар 2». */
  text: string;
  /** Сначала взятые премии, потом те, где одни номинации. */
  list: readonly Award[];
}

/** Премии вместе: есть победы — считаются только они; премий нет — null. */
export function toAwards(list: readonly Award[]): Awards | null {
  if (!list.length) return null;
  const wins = list.filter((a) => a.won);
  const lost = list.filter((a) => !a.won);
  const won = wins.length > 0;
  const counted = won ? wins : lost;
  return {
    won,
    count: counted.reduce((sum, a) => sum + a.count, 0),
    text:
      (won ? '' : 'номинации: ') +
      counted.map((a) => `${AWARD_NAMES[a.name]} ${a.count}`).join(', '),
    list: [...wins, ...lost],
  };
}

export const toAward = (
  name: AwardName,
  won: boolean,
  count: number,
): Award => ({ name, won, count });

/**
 * Премия окна с категориями из Wikidata. Память собирают раз в месяц, Wikidata бывает
 * новее: победа, о которой знает только она, делает премию взятой, и число тогда её.
 * Премии нет в памяти — всё из категорий; нет и там — undefined.
 */
export function withCategories(
  name: AwardName,
  known: Award | undefined,
  categories: Award['categories'],
): Award | undefined {
  const wins = categories?.wins.length ?? 0;
  const noms = categories?.noms.length ?? 0;
  if (wins && !known?.won) return { ...toAward(name, true, wins), categories };
  const award = known ?? (noms ? toAward(name, false, noms) : undefined);
  return award && { ...award, categories };
}
