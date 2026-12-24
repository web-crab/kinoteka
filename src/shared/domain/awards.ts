import { plural } from './titleMeta';

export type AwardName = 'oscar' | 'emmy' | 'globe' | 'annie';

/**
 * One prize of a title: the Oscars, the Golden Globes and the Annies are the memory's, the
 * Primetime Emmys of a series OMDb's. `text` is what the window shows.
 */
export interface Award {
  name: AwardName;
  /** true: won `count`; false: nominated `count` times and never won. */
  won: boolean;
  count: number;
  /** «4 «Оскара»», «59 «Эмми»»; without a win «3 номинации на «Оскар»». */
  text: string;
  /** The Globes and the Annies: won, and nominated without a win. */
  categories?: { wins: readonly string[]; noms: readonly string[] };
}

/** All the prizes of a title, as the laurels on its card count them. */
export interface Awards {
  /** true: `count` wins of all the prizes; false: no win at all, `count` nominations. */
  won: boolean;
  count: number;
  /** What is counted, for a screen reader: «7 «Оскаров», 5 «Золотых глобусов»». */
  text: string;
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
    text: counted.map((a) => a.text).join(', '),
    list,
  };
}

const FORMS = {
  oscar: ['«Оскар»', '«Оскара»', '«Оскаров»'],
  emmy: ['«Эмми»', '«Эмми»', '«Эмми»'],
  globe: ['«Золотой глобус»', '«Золотых глобуса»', '«Золотых глобусов»'],
  annie: ['«Энни»', '«Энни»', '«Энни»'],
} as const;

/** «Оскар», «Эмми» in quotes, as an award card names one. */
export const AWARD_NAMES: Record<AwardName, string> = {
  oscar: FORMS.oscar[0],
  emmy: FORMS.emmy[0],
  globe: FORMS.globe[0],
  annie: FORMS.annie[0],
};

/** «1 номинация», «5 номинаций». */
export const nominationsText = (count: number): string =>
  plural(count, 'номинация', 'номинации', 'номинаций');

export const awardsText = (count: number): string =>
  plural(count, 'награда', 'награды', 'наград');

export function toAward(name: AwardName, won: boolean, count: number): Award {
  const [one, few, many] = FORMS[name];
  const text = won
    ? plural(count, one, few, many)
    : `${nominationsText(count)} на ${one}`;
  return { name, won, count, text };
}
