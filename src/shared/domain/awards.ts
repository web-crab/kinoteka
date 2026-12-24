export type AwardName = 'oscar' | 'emmy' | 'globe' | 'annie';

/** As the site names them: no quotes and no endings, the number stands after: «Оскар 11». */
export const AWARD_NAMES: Record<AwardName, string> = {
  oscar: 'Оскар',
  emmy: 'Эмми',
  globe: 'Золотой глобус',
  annie: 'Энни',
};

/**
 * One prize of a title: the Oscars, the Golden Globes and the Annies are the memory's, the
 * Primetime Emmys of a series OMDb's.
 */
export interface Award {
  name: AwardName;
  /** true: won `count`; false: nominated `count` times and never won. */
  won: boolean;
  count: number;
  /** The Globes and the Annies: won, and nominated without a win. */
  categories?: { wins: readonly string[]; noms: readonly string[] };
}

/** All the prizes of a title, as the laurels on its card count them. */
export interface Awards {
  /** true: `count` wins of all the prizes; false: no win at all, `count` nominations. */
  won: boolean;
  count: number;
  /** What is counted, for a screen reader: «Оскар 7, Золотой глобус 5», «номинации: Оскар 2». */
  text: string;
  /** The prizes won, then the ones only nominated for. */
  list: readonly Award[];
}

/** The prizes together: the wins alone when there is any; null without prizes. */
export function toAwards(list: readonly Award[]): Awards | null {
  if (!list.length) return null;
  const won = list.some((a) => a.won);
  const counted = list.filter((a) => a.won === won);
  return {
    won,
    count: counted.reduce((sum, a) => sum + a.count, 0),
    text:
      (won ? '' : 'номинации: ') +
      counted.map((a) => `${AWARD_NAMES[a.name]} ${a.count}`).join(', '),
    list: [...counted, ...list.filter((a) => a.won !== won)],
  };
}

export const toAward = (
  name: AwardName,
  won: boolean,
  count: number,
): Award => ({ name, won, count });
