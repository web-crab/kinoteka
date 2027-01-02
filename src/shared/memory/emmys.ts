// «Эмми» с сайта Телеакадемии: у каждого сериала там страница со всеми его номинациями и
// победами. В Wikidata их почти нет, а в Википедии технические категории есть только с
// 2005 года. Номеров IMDb на страницах нет: сериал находится по названию и году церемонии.
// Без импортов с путями сайта: Node запускает этот файл как есть.
import type { PrizeEntry } from './globes.ts';
import { AGENT } from './job.ts';
import { linkByHand } from './byHand.ts';
import { sleep } from '../lib/sleep.ts';
import { nameKey, own } from './names.ts';

/** Номинация или победа на странице сериала. */
export interface EmmyEntry {
  year: number;
  won: boolean;
  /** Категория, как в адресе академии: «outstanding-drama-series». */
  category: string;
  /** Чья награда: адрес страницы человека у академии и имя. */
  bios: Bio[];
}

export type Bio = readonly [slug: string, name: string];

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

/** Кому награда: блок `entrants`, до названия сериала. */
function readBios(item: string): Bio[] {
  const [, block = ''] = item.split('class="entrants');
  const bios = new Map<string, string>();
  for (const [, slug, name] of block
    .split('class="show-name')[0]!
    .matchAll(/<a href="[^"]*\/bios\/([^"/]+)"[^>]*>([^<]*)<\/a>/g)) {
    if (name!.trim()) bios.set(slug!, decode(name!));
  }
  return [...bios];
}

/** Страница сериала; null — это не она (сайт поменял вид или ответил чем-то другим). */
export function readShow(html: string): EmmyShow | null {
  const title = /<title>([^<]*?)\s*\|[^<]*Emmy Awards/.exec(html)?.[1];
  // «N/A» — личные награды первых лет, без сериала.
  if (!title || title === 'N/A') return null;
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
          bios: readBios(item),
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

/** Академия → IMDb, где правилом не взять. */
const ALIASES: Record<string, string> = {
  'jack benny show': 'jack benny program',
  'sex and the city1': 'sex and the city',
  'jury duty presents company retreat': 'jury duty presents',
  'law and order true crime the menendez murders': 'law and order true crime',
  degrassi: 'degrassi the next generation',
  'batman the series': 'batman the animated series',
  'imaginationland south park': 'south park',
  'trilogy samurai jack': 'samurai jack',
  'come along with me adventure time': 'adventure time',
  'agatha christies poirot curtain poirots last case': 'poirot',
  'good wilt hunting fosters home for imaginary friends':
    'fosters home for imaginary friends',
  'destination imagination fosters home for imaginary friends':
    'fosters home for imaginary friends',
  'wheres lazlo camp lazlo': 'camp lazlo',
  'flip wilson show': 'flip',
  'nbcs saturday night': 'saturday night live',
  'love on the spectrum': 'love on the spectrum us',
  'ge theatre': 'general electric theatre',
  quincy: 'quincy me',
  'roots the next generation': 'roots the next generations',
  'jury duty': 'jury duty presents',
  'anne frank': 'anne frank the whole story',
  'north and south book 1': 'north and south book 1 north and south',
  'north and south book i': 'north and south book 1 north and south',
  'el camino a breaking bad movie': 'el camino',
  'carpool karaoke the series': 'carpool karaoke',
  'return to cranford': 'cranford',
  'disney mickey mouse': 'mickey mouse',
  'disney gravity falls': 'gravity falls',
  'disney phineas and ferb': 'phineas and ferb',
  'disney prep and landing': 'prep and landing',
  'star wars clone wars vol 2': 'star wars clone wars',
  duckman: 'duckman private dick family man',
  'buck rogers': 'buck rogers in the 25th century',
  'kurt cobain montage of heck': 'cobain montage of heck',
  'fyre the greatest party that never happened': 'fyre',
  'laurel canyon a place in time': 'laurel canyon',
  'traffic the miniseries': 'traffic',
  'reefer madness': 'reefer madness the movie musical',
  'librarian curse of the judas chalice':
    'librarian iii the curse of the judas chalice',
  'positively true adventures of the alleged texa':
    'positively true adventures of the alleged texas cheerleader murdering mom',
  'nicholas nickleby': 'life and adventures of nicholas nickleby',
  'living planet a portrait of the earth': 'living planet',
  'phil silver show': 'phil silvers show',
  palmerstown: 'palmerstown usa',
  'us steel hour': 'united states steel hour',
  'philco tv playhouse': 'philco television playhouse',
  'du pont show of the month': 'dupont show of the month',
  'du pont show of the week': 'dupont show of the week',
  'ford startime': 'startime',
};

/**
 * Канал или цикл, которые академия дописывает к названию, иногда обрывая: «Columbo NBC
 * Sunday Mystery Movie», «Upstairs, Downstairs Masterpiece Theatre».
 */
const SLOT =
  /(?<=\S)[\s:,–—-]+(An? )?(ABC|NBC|CBS|Hallmark Hall|Masterpiece|MASTERPIECE|Great Performances?|Hollywood Television|Bell System|Special World Premiere|World Premiere|Movie of the Week|The Big Event|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day (Night )?Movie)\b.*$/;

/** Чьё это: «Marvel's Daredevil», «Tennessee Williams' …», «Steven Spielberg Presents Taken». */
const OWNER = /^.{3,40}?(['’]s|s['’]|\bPresents:?)\s+(?=\S)/;

/**
 * Под какими названиями искать: `exact` — само название, без скобок, канала и автора;
 * `series` — без ведущего («The Daily Show With Jon Stewart»), только у сериалов; `parts` —
 * до и после двоеточия, для сезона антологии («American Horror Story: Coven», «The
 * Assassination of Gianni Versace: American Crime Story»): на IMDb это один сериал.
 */
export function keysOf(title: string): {
  exact: string[];
  series: string[];
  parts: string[];
} {
  const bare = title
    .replace(/\s*[([][^)\]]*[)\]]?/g, '')
    .replace(SLOT, '')
    .trim();
  const keys = [title, bare, bare.replace(OWNER, '')].map(nameKey);
  const exact = [...new Set(keys.flatMap((k) => [ALIASES[k] ?? k, k]))].filter(
    Boolean,
  );
  const host = bare.replace(OWNER, '').replace(/(\s+With\s|\/).*$/i, '');
  const series = [nameKey(host)].filter((k) => k && !exact.includes(k));
  const halves = bare.split(/:\s+|\s[-–—]\s/);
  const parts =
    halves.length > 1
      ? [halves[0]!, halves.at(-1)!].map(nameKey).filter((k) => k.length > 2)
      : [];
  return { exact, series, parts };
}

/** Кандидат из IMDb. */
export interface Named {
  imdb: number;
  type: string;
  /** 0 — не известен. */
  year: number;
  /** Год окончания сериала; 0 — идёт или не известен. */
  end: number;
  /** Документальный, по жанрам IMDb. */
  factual: boolean;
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
const IS_DOCUMENTARY = /documentary|non-?fiction/;

/**
 * Чья это награда среди тёзок: шёл в год церемонии, по типу подходит к её категориям, больше
 * голосов. Документальной категории — документальный; прокатный фильм — после телевизионных;
 * короткий метр и видео — последними.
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
  const factual = !series && categories.some((c) => IS_DOCUMENTARY.test(c));
  const rank = ({ type, factual: real }: Named) => {
    if (type === 'short' || type === 'video') return 0;
    if (factual) return real ? 2 : 1;
    if (type === 'movie') return 1;
    const suits = type === 'tvSeries' ? series : single;
    return suits ? 3 : 2;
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
  /variety-special|comedy-special|special-class|special-event|interactive|(documentary|nonfiction)-special|short-form/;

/** Сериал академии на IMDb в год церемонии; null — не нашёлся. */
export function findShow(
  title: string,
  year: number,
  categories: readonly string[],
  namesakes: (key: string) => readonly Named[],
): Named | null {
  const { exact, series, parts } = keysOf(title);
  const onAir = (key: string) =>
    pickNamed(
      year,
      categories,
      namesakes(key).filter((t) => t.type === 'tvSeries'),
    );
  for (const key of exact) {
    const found = pickNamed(year, categories, namesakes(key));
    if (found) return found;
  }
  for (const key of series) {
    const found = onAir(key);
    if (found) return found;
  }
  if (categories.some((c) => IS_EVENT.test(c))) return null;
  for (const key of parts) {
    const found = onAir(key);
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
      const { exact, series, parts } = keysOf(s.title);
      return [...exact, ...series, ...parts];
    }),
  );
  const index = new Map<string, Named[]>();
  return {
    add(line: string, votes: number) {
      const [id, type, title, orig, , year, end, , genres = ''] =
        line.split('\t');
      const imdb = Number(/^tt(\d+)$/.exec(id ?? '')?.[1]);
      if (!imdb || !type || !NAMED.has(type)) return;
      const t: Named = {
        imdb,
        type: own(type),
        year: Number(year) || 0,
        end: Number(end) || 0,
        factual: genres.includes('Documentary'),
        votes,
      };
      for (const key of new Set([title, orig].map((s) => nameKey(s ?? '')))) {
        if (!wanted.has(key)) continue;
        const same = index.get(key);
        if (same) same.push(t);
        else index.set(own(key), [t]);
      }
    },
    get: (key: string): readonly Named[] => index.get(key) ?? [],
  };
}

/** Награда сериала и чья она у академии. */
export interface EmmyPrize extends PrizeEntry {
  /** Категория, как у академии. */
  slug: string;
  bios: readonly Bio[];
}

/**
 * Награды с номерами IMDb. Церемония за церемонией: под одним названием академия держит и
 * старый сериал, и новый. `lost` — сериалы с номинациями, которым никто не подошёл; их
 * награды — в `rest`: людям они всё равно считаются.
 */
export function numberedEmmys(
  shows: Iterable<EmmyShow>,
  namesakes: (key: string) => readonly Named[],
): {
  entries: EmmyPrize[];
  rest: EmmyPrize[];
  lost: { title: string; count: number }[];
} {
  const entries: EmmyPrize[] = [];
  const rest: EmmyPrize[] = [];
  const lost: { title: string; count: number }[] = [];
  for (const { title, entries: all } of shows) {
    const years = new Map<number, EmmyEntry[]>();
    for (const e of all) {
      if (!emmyCategory(e.category)) continue;
      years.set(e.year, [...(years.get(e.year) ?? []), e]);
    }
    let count = 0;
    const link = linkByHand(title);
    for (const [year, prizes] of years) {
      const found = link
        ? { link }
        : findShow(
            title,
            year,
            prizes.map((p) => p.category),
            namesakes,
          );
      if (!found) count += prizes.length;
      for (const { won, category, bios } of prizes) {
        const prize = {
          won,
          category: emmyCategory(category)!,
          year,
          slug: category,
          bios,
        };
        if (!found) rest.push(prize);
        else if ('link' in found) entries.push({ ...found, ...prize });
        else entries.push({ imdb: found.imdb, ...prize });
      }
    }
    if (count) lost.push({ title, count });
  }
  entries.sort((a, b) => rankOf(a.category) - rankOf(b.category));
  return { entries, rest, lost };
}

/** emmys.json в репозитории с данными: прошлые церемонии не меняются, их не спрашивают снова. */
export interface EmmysFile {
  /** 2: с людьми. Файл без них собирается заново. */
  v: 2;
  cats: string[];
  /** Страницы людей у академии: [адрес, имя]. */
  bios: Bio[];
  /**
   * Адрес сериала у академии → название и награды: [год, победа 1 или 0, место в `cats`,
   * места в `bios`…].
   */
  shows: Record<string, [string, [number, 0 | 1, number, ...number[]][]]>;
}

export function packEmmys(shows: ReadonlyMap<string, EmmyShow>): EmmysFile {
  const cats: string[] = [];
  const at = new Map<string, number>();
  const bios: Bio[] = [];
  const bioAt = new Map<string, number>();
  const file: EmmysFile = { v: 2, cats, bios, shows: {} };
  for (const slug of [...shows.keys()].sort()) {
    const { title, entries } = shows.get(slug)!;
    if (!entries.length) continue;
    file.shows[slug] = [
      title,
      entries.map(({ year, won, category, bios: whose }) => {
        let cat = at.get(category);
        if (cat === undefined)
          at.set(category, (cat = cats.push(category) - 1));
        const people = whose.map((bio) => {
          let i = bioAt.get(bio[0]);
          if (i === undefined) bioAt.set(bio[0], (i = bios.push(bio) - 1));
          return i;
        });
        return [year, won ? 1 : 0, cat, ...people];
      }),
    ];
  }
  return file;
}

/** Сериалы из файла; пусто — файла нет или он другого вида. */
export function unpackEmmys(raw: unknown): Map<string, EmmyShow> {
  const { v, cats, bios, shows } = (raw ?? {}) as Partial<EmmysFile>;
  if (v !== 2 || !cats || !bios || !shows) return new Map();
  return new Map(
    Object.entries(shows).map(([slug, [title, entries]]) => [
      slug,
      {
        title,
        entries: entries.map(([year, won, cat, ...people]) => ({
          year,
          won: won === 1,
          category: cats[cat]!,
          bios: people.map((i) => bios[i]!),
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
  // Страницу разбирают сразу и не хранят: семь тысяч целиком не помещаются в 2 ГБ.
  const askEach = async <T>(
    paths: readonly string[],
    read: (page: string) => T,
  ): Promise<T[]> => {
    const pages: T[] = [];
    let next = 0;
    const worker = async () => {
      while (next < paths.length) {
        const i = next++;
        pages[i] = read(await askAcademy(paths[i]!, send, wait));
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    return pages;
  };
  const ask = (paths: readonly string[]) => askEach(paths, (page) => page);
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
  // Страницы на месте, а ссылок нет или пропали сами страницы (404): сайт переделали.
  if (!slugs.length) throw new Error('Телеакадемия: сериалов не нашлось');
  const pages = await askEach(
    slugs.map((slug) => `/shows/${slug}`),
    (page) => own(readShow(page)),
  );
  const shows = new Map(known);
  pages.forEach((show, i) => {
    if (show) shows.set(slugs[i]!, show);
  });
  return shows;
}
