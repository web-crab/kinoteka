import type { Media } from './types';

export type AwardName = 'oscar' | 'emmy' | 'globe';

/** Как их зовёт сайт: без кавычек и окончаний, число стоит после: «Оскар 11». */
export const AWARD_NAMES: Record<AwardName, string> = {
  oscar: 'Оскар',
  emmy: 'Эмми',
  globe: 'Золотой глобус',
};

/** Одна премия записи: все — из памяти. */
export interface Award {
  name: AwardName;
  /** true — взята `count` раз; false — `count` номинаций и ни одной победы. */
  won: boolean;
  count: number;
  /** Взятые, а без побед — номинации; нет — у «Оскаров» из прежнего файла памяти. */
  categories?: readonly string[];
}

/** Одна награда человека: взятая или номинация. */
export interface PersonAward {
  name: AwardName;
  won: boolean;
  /** Год церемонии. */
  year: number;
  category: string;
  /** За что; null — за всё сразу, или TMDB этой работы не знает. */
  work: { media: Media; tmdb: number } | null;
}

/** Сначала победы, потом номинации; из них — первым «Оскар», новые раньше. */
export const sortPersonAwards = (list: readonly PersonAward[]): PersonAward[] =>
  [...list].sort(
    (a, b) =>
      Number(b.won) - Number(a.won) ||
      Number(b.name === 'oscar') - Number(a.name === 'oscar') ||
      b.year - a.year,
  );

/** Все премии записи, как их считают лавры на карточке. */
export interface Awards {
  /** true — `count` побед во всех премиях; false — побед нет, `count` номинаций. */
  won: boolean;
  count: number;
  /** Что посчитано, для программы чтения с экрана: «Оскар 7, Золотой глобус 5», «номинации: Оскар 2». */
  text: string;
  /** Посчитанные премии: взятые, а побед нет — все, где номинации. */
  list: readonly Award[];
}

/** Премии вместе: есть победы — считаются только они; премий нет — null. */
export function toAwards(list: readonly Award[]): Awards | null {
  if (!list.length) return null;
  const wins = list.filter((a) => a.won);
  const won = wins.length > 0;
  const counted = won ? wins : list;
  return {
    won,
    count: counted.reduce((sum, a) => sum + a.count, 0),
    text:
      (won ? '' : 'номинации: ') +
      counted.map((a) => `${AWARD_NAMES[a.name]} ${a.count}`).join(', '),
    list: counted,
  };
}

/**
 * Награды человека одним числом, как у записи: каждая его победа, а без побед — каждая
 * номинация. На странице человека столько же карточек.
 */
export const personLaurels = (list: readonly PersonAward[]): Awards | null =>
  toAwards(
    (Object.keys(AWARD_NAMES) as AwardName[]).flatMap((name) => {
      const own = list.filter((a) => a.name === name);
      const wins = own.filter((a) => a.won).length;
      return own.length ? [toAward(name, wins > 0, wins || own.length)] : [];
    }),
  );

export const toAward = (
  name: AwardName,
  won: boolean,
  count: number,
): Award => ({ name, won, count });
