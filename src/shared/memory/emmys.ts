// «Эмми» с сайта Телеакадемии: у каждого сериала там страница со всеми его номинациями и
// победами. В Wikidata их почти нет, а в Википедии технические категории есть только с
// 2005 года. Номеров IMDb на страницах нет: сериал находится по названию и году церемонии.
// Без импортов с путями сайта: Node запускает этот файл как есть.
import type { PrizeEntry } from './globes.ts';
import { AGENT } from './job.ts';
import { sleep } from './links.ts';

/** Номинация или победа на странице сериала. */
export interface EmmyEntry {
  year: number;
  won: boolean;
  /** Категория, как в адресе академии: «outstanding-drama-series». */
  category: string;
}

export interface EmmyShow {
  title: string;
  entries: EmmyEntry[];
}

const decode = (s: string) =>
  s
    .replace(/&#0?39;|&rsquo;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&')
    .trim();

/** Страница сериала; null — это не она (сайт поменял вид или ответил чем-то другим). */
export function readShow(html: string): EmmyShow | null {
  const title = /<title>([^<]*?)\s*\|[^<]*Emmy Awards/.exec(html)?.[1];
  if (!title) return null;
  const entries = html
    .split(/<div class="nomination-item[ "]/)
    .slice(1)
    .flatMap((item) => {
      const m = /nominees-winners\/(\d{4})\/([a-z0-9-]+)"/.exec(item);
      if (!m) return [];
      return [
        {
          year: Number(m[1]),
          won: item.includes('winner-badge'),
          category: m[2]!,
        },
      ];
    });
  return { title: decode(title), entries };
}

const gender = (s: string) =>
  /actor-or-actress|performer/.test(s)
    ? 'Роль'
    : s.includes('actress')
      ? 'Женская роль'
      : 'Мужская роль';

/**
 * По порядку: категорию называет первое подошедшее правило. У академии их больше трёхсот, за
 * годы названия менялись; на сайте похожие стоят под одним. Null — награда не сериала.
 */
const CATEGORIES: [RegExp, string | null | ((s: string) => string)][] = [
  [/academy-honors|commercial/, null],
  [/casting/, 'Подбор актёров'],
  [/stunt/, 'Трюки'],
  [/hair/, 'Причёски'],
  [/makeup/, 'Грим'],
  [/costume/, 'Костюмы'],
  [/visual-effects/, 'Визуальные эффекты'],
  [/sound-editing/, 'Монтаж звука'],
  [/sound|audio/, 'Звук'],
  [/theme-music/, 'Музыка заставки'],
  [/main-title|motion-design/, 'Заставка'],
  [/cinematograph/, 'Операторская работа'],
  [/lighting/, 'Свет'],
  [/technical-direction|electronic/, 'Съёмка в студии'],
  [/editing/, 'Монтаж'],
  [/art-direction|production-design/, 'Работа художника'],
  [/choreography/, 'Хореография'],
  [/lyrics/, 'Песня'],
  [
    /music-(composition|direction|arranging|supervision)|in-music$|musician/,
    'Музыка',
  ],
  [/writing/, 'Сценарий'],
  [/directing|direction|director/, 'Режиссёр'],
  [/voice-over|narrator/, 'Озвучка'],
  [/guest/, (s) => `Гостевая ${gender(s).toLowerCase()}`],
  [
    /act(or|ress).*supporting|supporting-act/,
    (s) => `${gender(s)} второго плана`,
  ],
  [/supporting-role/, (s) => `${gender(s)} второго плана`],
  [/actor|actress/, gender],
  [/host/, 'Ведущий'],
  [/perform/, 'Выступление'],
  [/animat/, 'Анимация'],
  [/child/, 'Детская программа'],
  [/interactive/, 'Интерактивный проект'],
  [/short-form/, 'Короткие серии'],
  [/reality/, 'Реалити-шоу'],
  [/variety/, 'Развлекательная программа'],
  [/documentary|nonfiction|informational/, 'Документальная программа'],
  [/comedy-series/, 'Сериал (комедия)'],
  [/drama(tic)?-series/, 'Сериал (драма)'],
  [/miniseries|limited/, 'Мини-сериал'],
  [/movie/, 'Телефильм'],
];

/** Категория по-русски; null — награда не сериала (рекламный ролик, почётный знак). */
export function emmyCategory(slug: string): string | null {
  const found = CATEGORIES.find(([is]) => is.test(slug));
  if (!found) return 'Особая награда';
  return typeof found[1] === 'function' ? found[1](slug) : found[1];
}

/** Сначала награды самому сериалу, потом роли, режиссёр и сценарий, за ними технические. */
const FIRST = [
  /^(Сериал|Мини-сериал|Телефильм|Анимация|Короткие)|программа|шоу/,
  /^(Мужская роль|Женская роль|Роль)/,
  /роль/,
  /^Режиссёр/,
  /^Сценарий/,
];
const rankOf = (category: string) => {
  const rank = FIRST.findIndex((is) => is.test(category));
  return rank < 0 ? FIRST.length : rank;
};

/** Название для сравнения: без диакритики, знаков и артикля. */
export const nameKey = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|a|an) (?=.)/, '');

/**
 * Под какими названиями искать: `exact` — само название, без скобок и без имени цикла;
 * `parts` — до и после двоеточия, для сезона антологии («American Horror Story: Coven»,
 * «The Assassination of Gianni Versace: American Crime Story»): на IMDb это один сериал.
 */
export function keysOf(title: string): { exact: string[]; parts: string[] } {
  const bare = title
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/[\s:,–—-]*\bHallmark Hall of Fame\b[\s:,–—-]*/i, ' ');
  // «Armistead Maupin's Tales of the City» — на IMDb без автора.
  const own = bare.replace(/^.{3,40}?['’]s\s+(?=\S+\s+\S)/, '');
  const exact = [...new Set([title, bare, own].map(nameKey))].filter(Boolean);
  const halves = bare.split(/:\s+|\s[-–—]\s/);
  const parts =
    halves.length > 1
      ? [halves[0]!, halves.at(-1)!].map(nameKey).filter((k) => k.length > 2)
      : [];
  return { exact, parts };
}

/** Кандидат из IMDb. */
export interface Named {
  imdb: number;
  type: string;
  /** 0 — не известен. */
  year: number;
  /** Год окончания сериала; 0 — идёт или не известен. */
  end: number;
  votes: number;
}

/** Шёл ли кандидат к церемонии года: сезон наград кончается в мае, импортное опаздывает. */
function airedBy(year: number, t: Named): boolean {
  if (!t.year || t.year > year) return false;
  // Прокатный фильм — тёзка, а не участник; документальные с премьерой в кино были позже.
  if (t.type === 'movie' && t.year < 1990) return false;
  if (t.type === 'tvSeries') return !t.end || t.end >= year - 2;
  return (t.end || t.year) >= year - 2;
}

const IS_SERIES = /(comedy|drama|variety|reality|animated|nonfiction).*series/;
const IS_SINGLE = /movie|special|miniseries|limited/;

/**
 * Чья это награда среди тёзок: шёл в год церемонии, по типу подходит к её категориям, больше
 * голосов; прокатный фильм — последним. Null — никто.
 */
export function pickNamed(
  year: number,
  categories: readonly string[],
  named: readonly Named[],
): Named | null {
  const series = categories.some(
    (c) => IS_SERIES.test(c) && !IS_SINGLE.test(c),
  );
  const single = !series && categories.some((c) => IS_SINGLE.test(c));
  const rank = (t: Named) => {
    if (t.type === 'movie') return 0;
    return (series && t.type === 'tvSeries') ||
      (single && t.type !== 'tvSeries')
      ? 2
      : 1;
  };
  return (
    named
      .filter((t) => airedBy(year, t))
      .sort((a, b) => rank(b) - rank(a) || b.votes - a.votes)[0] ?? null
  );
}

/**
 * Награды отдельной программы: концерта, передачи о съёмках, игры по сериалу. Если её
 * самой на IMDb нет, половина её названия привела бы к чужому сериалу.
 */
const IS_EVENT =
  /variety-special|comedy-special|special-class|special-event|interactive|documentary|non-?fiction|short-form/;

/** Сериал академии на IMDb в год церемонии; null — не нашёлся. */
export function findShow(
  title: string,
  year: number,
  categories: readonly string[],
  namesakes: (key: string) => readonly Named[],
): Named | null {
  const { exact, parts } = keysOf(title);
  for (const key of exact) {
    const found = pickNamed(year, categories, namesakes(key));
    if (found) return found;
  }
  if (categories.some((c) => IS_EVENT.test(c))) return null;
  for (const key of parts) {
    const found = pickNamed(
      year,
      categories,
      namesakes(key).filter((t) => t.type === 'tvSeries'),
    );
    if (found) return found;
  }
  return null;
}

/** Что на IMDb бывает сериалом или передачей; у остального наград академии нет. */
const NAMED = new Set([
  'tvSeries',
  'tvMiniSeries',
  'tvMovie',
  'tvSpecial',
  'tvShort',
  'movie',
  'short',
  'video',
]);

/** Все, кто на IMDb носит нужные названия: строки title.basics с их голосами. */
export function nameIndex(shows: Iterable<EmmyShow>) {
  const wanted = new Set(
    [...shows].flatMap((s) => {
      const { exact, parts } = keysOf(s.title);
      return [...exact, ...parts];
    }),
  );
  const index = new Map<string, Named[]>();
  return {
    add(line: string, votes: number) {
      const [id, type, title, orig, , year, end] = line.split('\t');
      const imdb = Number(/^tt(\d+)$/.exec(id ?? '')?.[1]);
      if (!imdb || !type || !NAMED.has(type)) return;
      const t: Named = {
        imdb,
        type,
        year: Number(year) || 0,
        end: Number(end) || 0,
        votes,
      };
      for (const key of new Set([title, orig].map((s) => nameKey(s ?? '')))) {
        if (!wanted.has(key)) continue;
        const same = index.get(key);
        if (same) same.push(t);
        else index.set(key, [t]);
      }
    },
    get: (key: string): readonly Named[] => index.get(key) ?? [],
  };
}

/**
 * Награды с номерами IMDb. Церемония за церемонией: под одним названием академия держит и
 * старый сериал, и новый. `lost` — сериалы с номинациями, которым никто не подошёл.
 */
export function numberedEmmys(
  shows: Iterable<EmmyShow>,
  namesakes: (key: string) => readonly Named[],
): { entries: PrizeEntry[]; lost: { title: string; count: number }[] } {
  const entries: PrizeEntry[] = [];
  const lost: { title: string; count: number }[] = [];
  for (const { title, entries: all } of shows) {
    const years = new Map<number, EmmyEntry[]>();
    for (const e of all) {
      if (!emmyCategory(e.category)) continue;
      years.set(e.year, [...(years.get(e.year) ?? []), e]);
    }
    let count = 0;
    for (const [year, prizes] of years) {
      const found = findShow(
        title,
        year,
        prizes.map((p) => p.category),
        namesakes,
      );
      if (!found) count += prizes.length;
      else {
        for (const { won, category } of prizes) {
          entries.push({
            imdb: found.imdb,
            won,
            category: emmyCategory(category)!,
          });
        }
      }
    }
    if (count) lost.push({ title, count });
  }
  entries.sort((a, b) => rankOf(a.category) - rankOf(b.category));
  return { entries, lost };
}

/** emmys.json в репозитории с данными: прошлые церемонии не меняются, их не спрашивают снова. */
export interface EmmysFile {
  v: 1;
  cats: string[];
  /** Адрес сериала у академии → название и награды: [год, победа 1 или 0, место в `cats`]. */
  shows: Record<string, [string, [number, 0 | 1, number][]]>;
}

export function packEmmys(shows: ReadonlyMap<string, EmmyShow>): EmmysFile {
  const cats: string[] = [];
  const at = new Map<string, number>();
  const file: EmmysFile = { v: 1, cats, shows: {} };
  for (const slug of [...shows.keys()].sort()) {
    const { title, entries } = shows.get(slug)!;
    if (!entries.length) continue;
    file.shows[slug] = [
      title,
      entries.map(({ year, won, category }) => {
        let cat = at.get(category);
        if (cat === undefined)
          at.set(category, (cat = cats.push(category) - 1));
        return [year, won ? 1 : 0, cat];
      }),
    ];
  }
  return file;
}

/** Сериалы из файла; пусто — файла нет или он другого вида. */
export function unpackEmmys(raw: unknown): Map<string, EmmyShow> {
  const { v, cats, shows } = (raw ?? {}) as Partial<EmmysFile>;
  if (v !== 1 || !cats || !shows) return new Map();
  return new Map(
    Object.entries(shows).map(([slug, [title, entries]]) => [
      slug,
      {
        title,
        entries: entries.map(([year, won, cat]) => ({
          year,
          won: won === 1,
          category: cats[cat]!,
        })),
      },
    ]),
  );
}

const ACADEMY = 'https://www.televisionacademy.com';
const AT_ONCE = 5;
/** Пауза каждого из них между страницами. */
const PAUSE = 200;

/** Страница академии; '' — такой нет. Занятому серверу — вопрос ещё раз, позже. */
async function askAcademy(
  path: string,
  send: typeof fetch,
  wait: (ms: number) => Promise<void>,
): Promise<string> {
  for (let tries = 1; ; tries++) {
    await wait(PAUSE);
    const r = await send(ACADEMY + path, { headers: { 'User-Agent': AGENT } });
    if (r.ok) return r.text();
    if (r.status === 404) return '';
    if (tries === 5) throw new Error(`Телеакадемия, ${path}: ${r.status}`);
    await wait((Number(r.headers.get('Retry-After')) || 10 * tries) * 1000);
  }
}

const found = (text: string, what: RegExp) => [
  ...new Set([...text.matchAll(what)].map((m) => m[1]!)),
];

/**
 * Сериалы академии с наградами. Без прежнего файла — все, из карты сайта: около семи тысяч
 * страниц, полчаса. Дальше — только номинанты этого года и прошлого.
 */
export async function gatherEmmys(
  known: ReadonlyMap<string, EmmyShow>,
  year: number,
  send: typeof fetch,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<Map<string, EmmyShow>> {
  const ask = async (paths: readonly string[]): Promise<string[]> => {
    const pages: string[] = [];
    let next = 0;
    const worker = async () => {
      while (next < paths.length) {
        const i = next++;
        pages[i] = await askAcademy(paths[i]!, send, wait);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    return pages;
  };
  let lists: string[];
  if (known.size) {
    const years = await ask(
      [year - 1, year].map((y) => `/awards/nominees-winners/${y}`),
    );
    lists = await ask(
      found(years.join(), /(\/awards\/nominees-winners\/\d{4}\/[a-z0-9-]+)"/g),
    );
  } else {
    const [map = ''] = await ask(['/sitemap.xml']);
    lists = await ask(found(map, /<loc>[^<]*?(\/sitemap_\d+\.xml)/g));
  }
  const slugs = found(lists.join(), /\/shows\/([a-z0-9-]+)["<]/g);
  const pages = await ask(slugs.map((slug) => `/shows/${slug}`));
  const shows = new Map(known);
  pages.forEach((page, i) => {
    const show = readShow(page);
    if (show) shows.set(slugs[i]!, show);
  });
  return shows;
}
