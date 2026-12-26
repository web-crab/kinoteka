// Связи наград с TMDB, которые по номеру IMDb не получаются: у IMDb и TMDB сериал поделён
// по-разному. Только для наград: оценка и годы такого номера IMDb — чужие.
import { nameKey } from './names.ts';
import { readLink, type Link } from './links.ts';

/** Название у академии или страница в Википедии (`nameKey`) → запись TMDB. */
const BY_HAND: Record<string, string> = {
  // На IMDb «Монстр» — один сериал, на TMDB каждый сезон — свой.
  'dahmer monster the jeffrey dahmer story': 't113988',
  'monsters the lyle and erik menendez story': 't225634',
  'monster the ed gein story': 't286801',
  // На TMDB есть, но без номера IMDb.
  'sherlock the abominable bride masterpiece': 'm379170',
  // На IMDb отдельно, на TMDB — внутри «24».
  '24 redemption': 't1973',
  '24 live another day': 't1973',
  // На TMDB все «Главные подозреваемые» — сезоны одного сериала.
  'prime suspect 2 mystery': 't2583',
  'prime suspect 3 mystery': 't2583',
  'prime suspect scent of darkness': 't2583',
  'prime suspect 5 errors of judgement': 't2583',
  'prime suspect 6 the last witness masterpiece the': 't2583',
  'prime suspect the final act masterpiece theatre': 't2583',
};

export const linkByHand = (title: string): Link | undefined =>
  readLink(BY_HAND[nameKey(title)] ?? '') ?? undefined;
