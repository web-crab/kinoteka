// The Golden Globes from the ceremonies' pages of the English Wikipedia: neither Wikidata
// nor OMDb holds them whole. The pages differ by year (a table of cells, a heading a
// category, winners alone), but in each a category is followed by its entries, the winner in
// bold. No imports with paths of the site: Node runs this file as it is.

/** A win or a nomination of a title. */
export interface CeremonyEntry {
  won: boolean;
  /** In Russian, as the site shows it: «Фильм (драма)». */
  category: string;
  /** The title's page on the English Wikipedia. */
  page: string;
  /** Its name in the entry: finds another link of the same name when `page` is no film. */
  name: string;
  /** Страницы тех, чья это награда; у награды самому фильму — пусто. */
  people: string[];
  year?: number;
}

/** «1st», «22nd», «83rd». */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** Страница церемонии в английской Википедии и год, когда её провели. */
export interface Ceremony {
  page: string;
  year: number;
}

/** «Глобусы»: от первой церемонии (1944) до той, что в этом году. */
export const globeCeremonies = (year: number): Ceremony[] =>
  Array.from({ length: year - 1943 }, (_, i) => ({
    page: `${ordinal(i + 1)} Golden Globe Awards`,
    year: 1944 + i,
  }));

/** Награда без номинантов: всё, что под ней, — взято. */
export const SPECIAL = 'Особая награда';

const genreOf = (s: string) =>
  /musical|comedy/i.test(s)
    ? ' (комедия или мюзикл)'
    : /drama/i.test(s)
      ? ' (драма)'
      : '';

const MINI = /mini-?series|limited|made for tele|television film/i;
const byGender = (s: string) => (/actress/i.test(s) ? 'Женская' : 'Мужская');

/** Checked in order: the first that fits names the category. Null: not a title's award. */
const CATEGORIES: [RegExp, string | null | ((s: string) => string)][] = [
  [
    /demille|carol burnett|new star|newcomer|promising|world film favorite|henrietta|ambassador|miss golden|special|honorary|television achievement|stand-?up|podcast/i,
    null,
  ],
  [/box office/i, 'Достижение в прокате'],
  [/animated/i, 'Анимационный фильм'],
  [/documentary/i, 'Документальный фильм'],
  [/foreign|non-english/i, 'Фильм на иностранном языке'],
  [/international understanding/i, 'Содействие взаимопониманию'],
  [/screenplay/i, 'Сценарий'],
  [/director/i, 'Режиссёр'],
  [/song/i, 'Песня'],
  [/score/i, 'Музыка'],
  [/cinematography/i, 'Операторская работа'],
  [
    /supporting act(or|ress)|act(or|ress).*supporting/i,
    (s) => `${byGender(s)} роль второго плана`,
  ],
  [
    /act(or|ress)/i,
    (s) =>
      `${byGender(s)} роль${MINI.test(s) ? ' (мини-сериал или телефильм)' : genreOf(s)}`,
  ],
  [MINI, 'Мини-сериал или телефильм'],
  [/television|tv|series/i, (s) => `Сериал${genreOf(s)}`],
  [/picture|film/i, (s) => `Фильм${genreOf(s)}`],
];

/** A category in Russian by its English name; null when it is not a title's award. */
export function categoryOf(name: string): string | null {
  const found = CATEGORIES.find(([is]) => is.test(name))?.[1];
  return typeof found === 'function' ? found(name) : (found ?? null);
}

const clean = (text: string) =>
  text
    .replace(/<!--[\s\S]*?-->/g, '')
    // Отозванная номинация зачёркнута.
    .replace(/<s>.*?<\/s>/g, '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[\s\S]*?<\/ref>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\{\{(?:double-)?dagger\}\}/gi, '')
    .replace(/<\/?(?:big|small|br|center)[^>]*>/gi, '');

const LINK = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/;

/** The first link of a text: its page and the words it shows. */
function linkIn(text: string): { page: string; name: string } | null {
  const [, page, name] = LINK.exec(text) ?? [];
  return page ? { page: page.trim(), name: name ?? page } : null;
}

/** The heading's own words and where its link leads: «Actor» is told by the link. */
function nameOf(heading: string): string {
  const link = linkIn(heading);
  if (link && /award/i.test(link.page)) return link.page;
  return heading.replace(new RegExp(LINK, 'g'), (_, p, t) => t ?? p).trim();
}

/** A cell without its attributes: «valign="top" | text» → «text». */
const cellText = (cell: string) =>
  cell.replace(/^[^[{|]*=[^[{|]*\|/, '').trim();

/** Категория в шапке клетки: страница, куда ведёт её ссылка, и слова, что видны. */
interface OwnCategory {
  name: string;
  shown: string;
}

/** «{{Award category|#F9EFAA|Best Director}}» → «Best Director». */
function ownCategory(text: string): OwnCategory | null {
  const own = /\{\{Award ?category\|[^|]*\|(.+?)\}\}/i.exec(text)?.[1];
  if (!own) return null;
  return {
    name: nameOf(own),
    shown: own.replace(new RegExp(LINK, 'g'), (_, p, t) => t ?? p).trim(),
  };
}

/** A title's name to compare by: no quotes, no case. */
export const norm = (s: string) =>
  s
    .replace(/['"“”]/g, '')
    .trim()
    .toLowerCase();

/** The parts in italics, then those in quotes (a song, an episode), without the bold marks. */
function namedIn(entry: string): string[] {
  const plain = entry.replace(/'{5}/g, "''").replace(/'{3}/g, '');
  return [/''(.+?)''/g, /["“]([^"”]+)["”]/g].flatMap((part) =>
    [...plain.matchAll(part)].map((m) => m[1]!),
  );
}

/** Награда самому фильму: людей в строке не читаем, там студия или режиссёр для справки. */
const OF_TITLE =
  /^(Фильм|Сериал|Мини-сериал|Художественный|Анимационный|Документальный|Игровой|Содействие|Достижение|Особая)/;

/**
 * Чья награда: ссылки вне названий. У роли — первая, дальше бывает персонаж; автор книги,
 * по которой снят фильм («based on … by»), не в счёт.
 */
function peopleIn(entry: string, category: string): string[] {
  if (OF_TITLE.test(category)) return [];
  const text = entry
    .replace(/&[mn]dash;|\{\{[ns]dash\}\}/gi, '–')
    .replace(/'{5}/g, "''")
    .replace(/'{3}/g, '')
    .replace(/''.+?''/g, ' ')
    .replace(/["“][^"”]*["”]/g, ' ')
    .replace(/\b(?:based on|from)\b[^–—]*?\bby\b.*$/i, '');
  const links = [...text.matchAll(new RegExp(LINK, 'g'))].map((m) =>
    m[1]!.trim(),
  );
  return /роль/i.test(category) ? links.slice(0, 1) : [...new Set(links)];
}

/** Headings after which no awards are listed, though titles are. */
const OTHER =
  /multiple|most |presenter|ceremony|broadcast|reference|see also|external|wins by|statistic|breakdown|notes|memoriam|performers|gallery|controvers|reception|trailer/i;

/** A category with its entries as the page writes them. */
interface Group {
  category: string;
  /** Under «Winners»: the page names no nominees and marks nobody. */
  winnersAlone: boolean;
  entries: { deep: boolean; bold: boolean; text: string }[];
}

/** Категория по-русски: `name` — её страница, `shown` — слова шапки; null — не награда. */
export type CategoryOf = (name: string, shown?: string) => string | null;

function readGroups(text: string, categoryOf: CategoryOf): Group[] {
  const lines = clean(text).split('\n');
  const groups: Group[] = [];
  let group: Group | null = null;
  let skip = true;
  /** The level of the section left out: its own parts are left out with it. */
  let skipped = Infinity;
  let winnersAlone = false;
  // The table's last row of headings, the cell of the row read now, a heading over several.
  let heads: string[] = [];
  let headRow = false;
  let cell = -1;
  let over = '';
  const start = (name: string, shown?: string) => {
    const category = categoryOf(name, shown);
    group = category ? { category, winnersAlone, entries: [] } : null;
    if (group) groups.push(group);
  };
  const add = (entry: string, deep: boolean) => {
    if (entry) {
      group?.entries.push({ deep, bold: entry.startsWith("'''"), text: entry });
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    const heading = /^(={2,})\s*(.+?)\s*\1$/.exec(line);
    if (heading) {
      const name = nameOf(heading[2]!);
      group = null;
      heads = [];
      over = '';
      const level = heading[1]!.length;
      if (level > skipped) continue;
      skipped = Infinity;
      if (OTHER.test(name)) {
        skip = true;
        skipped = level;
      } else if (
        /winner|nomin|categor|award|achievement|television/i.test(name) ||
        categoryOf(name)
      ) {
        skip = false;
      }
      if (/^winners$/i.test(name)) winnersAlone = true;
      if (!skip) start(name);
      continue;
    }
    if (skip) continue;
    if (line.startsWith('{|')) {
      heads = [];
      cell = -1;
    } else if (line.startsWith('|-') || line.startsWith('|}')) {
      headRow = false;
      cell = -1;
      if (line.startsWith('|}')) heads = [];
    } else if (line.startsWith('!')) {
      if (!headRow) heads = [];
      headRow = true;
      group = null;
      for (const part of line.slice(1).split('!!')) {
        const name = nameOf(cellText(part));
        if (/colspan/i.test(part)) over = name;
        // «Drama» under «Best Motion Picture» means nothing alone.
        heads.push(/award/i.test(name) ? name : `${over} ${name}`);
      }
    } else if (line.startsWith('|')) {
      cell++;
      const body = cellText(line.slice(1));
      const own = ownCategory(body);
      if (own) start(own.name, own.shown);
      else if (heads.length) start(heads[Math.min(cell, heads.length - 1)]!);
      else group = null;
      if (!own && body.startsWith("'''")) add(body, false);
    } else if (line.startsWith(';')) {
      start(nameOf(line.slice(1)));
    } else if (/^\{\{Award ?category/i.test(line)) {
      const own = ownCategory(line);
      if (own) start(own.name, own.shown);
    } else if (/^[*:]/.test(line)) {
      add(line.replace(/^[*:\s]+/, ''), /^[*:]{2}/.test(line));
    } else if (line.startsWith("'''")) add(line, false);
  }
  return groups;
}

/**
 * Every win and nomination of a ceremony's page, in its order. `boldAlone`: побеждает только
 * выделенное: на странице до церемонии победителей ещё нет.
 */
export function readCeremony(
  text: string,
  rules: { categoryOf: CategoryOf; boldAlone?: boolean } = { categoryOf },
): CeremonyEntry[] {
  const groups = readGroups(text, rules.categoryOf);
  // A title in quotes, without a link: the page links it elsewhere.
  const pages = new Map<string, string>();
  for (const { text } of groups.flatMap((g) => g.entries)) {
    for (const part of namedIn(text)) {
      const link = linkIn(part);
      const key = link && norm(link.name);
      if (key && !pages.has(key)) pages.set(key, link.page);
    }
  }
  return groups.flatMap(({ category, winnersAlone, entries }) => {
    const marked = entries.some((e) => e.bold);
    const nested = entries.some((e) => e.deep);
    return entries.flatMap((e) => {
      const won =
        category === SPECIAL ||
        (marked
          ? e.bold
          : winnersAlone || (nested && !e.deep && !rules.boldAlone));
      for (const part of namedIn(e.text)) {
        const { page, name } = linkIn(part) ?? {
          page: pages.get(norm(part)),
          name: part,
        };
        if (page) {
          const people = peopleIn(e.text, category);
          return [{ won, category, page, name, people }];
        }
      }
      return [];
    });
  });
}
