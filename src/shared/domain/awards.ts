import { plural } from './titleMeta';

export type AwardName = 'oscar' | 'emmy';

/**
 * The one award a card shows: the Oscars of a film (the memory's), the Primetime Emmys of a
 * series (OMDb's). Ready to draw: `text` is what the window shows and a screen reader hears.
 */
export interface Award {
  name: AwardName;
  /** true: won `count`; false: nominated `count` times and never won. */
  won: boolean;
  count: number;
  /** «4 «Оскара»», «59 «Эмми»»; without a win «3 номинации на «Оскар»». */
  text: string;
}

const FORMS = {
  oscar: ['«Оскар»', '«Оскара»', '«Оскаров»'],
  emmy: ['«Эмми»', '«Эмми»', '«Эмми»'],
} as const;

/** «Оскар», «Эмми» in quotes, as an award card names one. */
export const AWARD_NAMES: Record<AwardName, string> = {
  oscar: FORMS.oscar[0],
  emmy: FORMS.emmy[0],
};

/** «1 номинация», «5 номинаций». */
export const nominationsText = (count: number): string =>
  plural(count, 'номинация', 'номинации', 'номинаций');

export function toAward(name: AwardName, won: boolean, count: number): Award {
  const [one, few, many] = FORMS[name];
  const text = won
    ? plural(count, one, few, many)
    : `${nominationsText(count)} на ${one}`;
  return { name, won, count, text };
}
