// «Оскары» для памяти: страницы церемоний в английской Википедии, тем же разбором, что у
// «Глобусов». В Wikidata их не все: нет трети операторских и почти всех песен.
import { ordinal, SPECIAL } from './ceremonies.ts';
import { gatherPrizes } from './globes.ts';

/** Страницы церемоний: от первой (1929) до той, что в этом году. */
export const oscarPages = (year: number): string[] =>
  Array.from(
    { length: year - 1928 },
    (_, i) => `${ordinal(i + 1)} Academy Awards`,
  );

const byGender = (s: string) => (/actress/i.test(s) ? 'Женская' : 'Мужская');

/** По порядку: категорию называет первое подошедшее правило. Null — награда не фильма. */
const CATEGORIES: [RegExp, string | null | ((s: string) => string)][] = [
  [/hersholt|thalberg|governors|scientific|technical|sawyer|commend/i, null],
  [/honorary|juvenile|special (?!effects|visual)/i, SPECIAL],
  [/casting/i, 'Подбор актёров'],
  [/supporting/i, (s) => `${byGender(s)} роль второго плана`],
  [/\bact(or|ress)\b/i, (s) => `${byGender(s)} роль`],
  [/assistant director/i, 'Ассистент режиссёра'],
  [/dance/i, 'Хореография'],
  [/art direction|production design/i, 'Работа художника'],
  [/direct(or|ing)\b/i, 'Режиссёр'],
  [/adapted screenplay/i, 'Адаптированный сценарий'],
  [/original screenplay/i, 'Оригинальный сценарий'],
  [/best story/i, 'Сюжет'],
  [/title writing/i, 'Титры'],
  [/score/i, 'Музыка'],
  [/\bsong\b/i, 'Песня'],
  [/sound (effects|editing)/i, 'Монтаж звука'],
  [/sound/i, 'Звук'],
  [/film editing/i, 'Монтаж'],
  [/cinematography/i, 'Операторская работа'],
  [/costume/i, 'Костюмы'],
  [/makeup/i, 'Грим'],
  [/(visual|special|engineering) effects/i, 'Визуальные эффекты'],
  [/animated short/i, 'Анимационный короткометражный фильм'],
  [/animated/i, 'Анимационный фильм'],
  [/documentary.*short/i, 'Документальный короткометражный фильм'],
  [/documentary/i, 'Документальный фильм'],
  [/live action|short subject/i, 'Игровой короткометражный фильм'],
  [/foreign|international/i, 'Фильм на иностранном языке'],
  [/artistic picture/i, 'Художественный фильм'],
  [/best (motion )?picture|outstanding/i, 'Фильм'],
];

/**
 * Категория по-русски: `name` — её страница, `shown` — слова шапки: «Best
 * Sound Effects» на странице звука — его монтаж.
 */
export function oscarCategory(name: string, shown = ''): string | null {
  const text = `${name} / ${shown}`;
  const found = CATEGORIES.find(([is]) => is.test(text))?.[1];
  return typeof found === 'function' ? found(text) : (found ?? null);
}

/** «Оскары» всех церемоний по год включительно. */
export const gatherOscars = (year: number, send: typeof fetch) =>
  gatherPrizes(oscarPages(year), oscarCategory, send);
