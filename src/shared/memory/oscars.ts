// «Оскары» для памяти. Главный источник — открытая таблица базы Академии
// (github.com/DLu/oscar_data, BSD-2): у фильмов и людей в ней сразу номера IMDb. Её ведёт один
// человек: церемонии, которых в ней ещё нет, и все, если она пропала, берутся со страниц
// Википедии, тем же разбором, что у «Глобусов».
import { ordinal, SPECIAL, type Ceremony } from './ceremonies.ts';
import { gatherPrizes, type PrizeEntry } from './globes.ts';

const TABLE =
  'https://raw.githubusercontent.com/DLu/oscar_data/main/oscars.csv';

/** Первые церемонии шли не раз в год. */
const FIRST = [1929, 1930, 1930, 1931, 1932];
const yearOf = (n: number) => FIRST[n - 1] ?? n + 1928;

/** Страницы церемоний: от первой до той, что в этом году. */
export const oscarCeremonies = (year: number): Ceremony[] =>
  Array.from({ length: year - 1928 }, (_, i) => ({
    page: `${ordinal(i + 1)} Academy Awards`,
    year: yearOf(i + 1),
  }));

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
  [/best story|original story/i, 'Сюжет'],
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
  [/animated.*short|short.*animated/i, 'Анимационный короткометражный фильм'],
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

/** Награда человеку за всё сразу, без фильма. */
const HONORARY = 'Почётная награда';

const numbers = (ids: string, kind: string) =>
  ids
    .split(/[|,]/)
    .filter((id) => id.startsWith(kind))
    .map((id) => Number(id.slice(2)));

/** Таблица: колонки через табуляцию, люди и фильмы одной награды через «|». */
export function readOscars(table: string): {
  /** Сколько церемоний в таблице. */
  ceremonies: number;
  entries: PrizeEntry[];
} {
  const [head = '', ...rows] = table.split(/\r?\n/);
  const at = new Map(head.split('\t').map((name, i) => [name, i]));
  let ceremonies = 0;
  const entries = rows.flatMap((row): PrizeEntry[] => {
    const cells = row.split('\t');
    const cell = (name: string) => cells[at.get(name) ?? -1] ?? '';
    const ceremony = Number(cell('Ceremony'));
    if (!ceremony || cell('Class') === 'SciTech') return [];
    const category = oscarCategory(cell('CanonicalCategory'));
    if (!category) return [];
    ceremonies = Math.max(ceremonies, ceremony);
    const films = numbers(cell('FilmId'), 'tt');
    const people = [...new Set(numbers(cell('NomineeIds'), 'nm'))];
    const prize = {
      won: cell('Winner') === 'True',
      category: category === SPECIAL && !films.length ? HONORARY : category,
      year: yearOf(ceremony),
    };
    // Одна награда за несколько фильмов (первые годы): каждому фильму, а человеку — раз.
    const [first, ...others] = films;
    return [
      { ...(first && { imdb: first }), ...prize, people },
      ...others.map((imdb) => ({ imdb, ...prize })),
    ];
  });
  return { ceremonies, entries };
}

/** «Оскары» всех церемоний по год включительно. */
export async function gatherOscars(year: number, send: typeof fetch) {
  let table: ReturnType<typeof readOscars> = { ceremonies: 0, entries: [] };
  try {
    const r = await send(TABLE);
    if (r.ok) table = readOscars(await r.text());
  } catch {
    // Таблицы нет: все церемонии — из Википедии.
  }
  const { ceremonies, entries } = table;
  const missing = oscarCeremonies(year).slice(ceremonies);
  if (!missing.length) return { ceremonies, read: entries.length, entries };
  try {
    const rest = await gatherPrizes(
      missing,
      { categoryOf: oscarCategory, boldAlone: true },
      send,
    );
    return {
      ceremonies: ceremonies + rest.ceremonies,
      read: entries.length + rest.read,
      entries: [...entries, ...rest.entries],
    };
  } catch (e) {
    if (!ceremonies) throw e;
    return { ceremonies, read: entries.length, entries };
  }
}
