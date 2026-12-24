// The Golden Globes and the Annies from the ceremonies' pages of the English Wikipedia:
// neither Wikidata nor OMDb holds them whole. The pages differ by year (a table of cells,
// a heading a category, winners alone), but in each a category is followed by its entries,
// the winner in bold. No imports with paths of the site: Node runs this file as it is.

export type PrizeName = 'globe' | 'annie';

/** A win or a nomination of a title. */
export interface CeremonyEntry {
  won: boolean;
  /** In Russian, as the site shows it: «Фильм (драма)». */
  category: string;
  /** The title's page on the English Wikipedia. */
  page: string;
  /** Its name in the entry: finds another link of the same name when `page` is no film. */
  name: string;
}

const PAGES = {
  // The first in 1944.
  globe: { first: 1, before: 1943, title: 'Golden Globe Awards' },
  // Before the 20th (1992) the Annies went to people, not titles.
  annie: { first: 20, before: 1973, title: 'Annie Awards' },
} as const;

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** The names of the ceremonies' pages, up to the year's. */
export function ceremonyPages(prize: PrizeName, year: number): string[] {
  const { first, before, title } = PAGES[prize];
  return Array.from(
    { length: year - before - first + 1 },
    (_, i) => `${ordinal(first + i)} ${title}`,
  );
}

const GENRE = (s: string) =>
  /musical|comedy/i.test(s)
    ? ' (комедия или мюзикл)'
    : /drama/i.test(s)
      ? ' (драма)'
      : '';

/** Checked in order: the first that fits names the category. Null: not a title's award. */
const CATEGORIES: Record<
  PrizeName,
  [RegExp, string | null | ((s: string) => string)][]
> = {
  globe: [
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
      (s) => `${/actress/i.test(s) ? 'Женская' : 'Мужская'} роль второго плана`,
    ],
    [
      /act(or|ress)/i,
      (s) =>
        `${/actress/i.test(s) ? 'Женская' : 'Мужская'} роль${
          /mini-?series|limited|made for tele|television film/i.test(s)
            ? ' (мини-сериал или телефильм)'
            : GENRE(s)
        }`,
    ],
    [
      /mini-?series|limited|made for tele|television film/i,
      'Мини-сериал или телефильм',
    ],
    [/television|tv|series/i, (s) => `Сериал${GENRE(s)}`],
    [/picture|film/i, (s) => `Фильм${GENRE(s)}`],
  ],
  annie: [
    [
      /mccay|foray|iwerks|certificate|special achievement|student|commercial|promotional|interactive|game|juried|sponsored/i,
      null,
    ],
    [/live[- ]action/i, 'Анимация в игровом фильме'],
    [/effects/i, 'Анимационные эффекты'],
    [/character animation|animated character|animator/i, 'Анимация персонажей'],
    [/character design/i, 'Дизайн персонажей'],
    [/storyboard/i, 'Раскадровка'],
    [/production design|background|layout/i, 'Художник-постановщик'],
    [/voice/i, 'Озвучка'],
    [/direct/i, 'Режиссура'],
    [/writ/i, 'Сценарий'],
    [/music|song|score/i, 'Музыка'],
    [/edit/i, 'Монтаж'],
    [/independent/i, 'Независимый анимационный фильм'],
    [/short/i, 'Короткометражный мультфильм'],
    [/home (video|entertainment)|direct-to/i, 'Мультфильм для видео'],
    [
      /special production|limited series|best special/i,
      'Мультфильм-спецвыпуск',
    ],
    [/preschool/i, 'Мультсериал для малышей'],
    [/children/i, 'Мультсериал для детей'],
    [/general audience|mature/i, 'Мультсериал для всех'],
    [/feature|theatrical/i, 'Анимационный фильм'],
    [/television|tv|media/i, 'Мультсериал'],
    [/individual/i, 'Личное достижение'],
  ],
};

/** A category in Russian by its English name; null when it is not a title's award. */
export function categoryOf(prize: PrizeName, name: string): string | null {
  const found = CATEGORIES[prize].find(([is]) => is.test(name))?.[1];
  return typeof found === 'function' ? found(name) : (found ?? null);
}

const clean = (text: string) =>
  text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[\s\S]*?<\/ref>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\{\{(?:double-)?dagger\}\}/gi, '')
    .replace(/<\/?(?:big|small|br|center)[^>]*>/gi, '');

const LINK = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/;
/** The heading's own words and where its link leads: «Actor» is told by the link. */
function nameOf(heading: string): string {
  const link = LINK.exec(heading);
  if (link && /award/i.test(link[1]!)) return link[1]!;
  return heading.replace(new RegExp(LINK, 'g'), (_, p, t) => t ?? p).trim();
}

/** A cell without its attributes: «valign="top" | text» → «text». */
const cellText = (cell: string) =>
  cell.replace(/^[^[{|]*=[^[{|]*\|/, '').trim();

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

/** Headings after which no awards are listed, though titles are. */
const OTHER =
  /multiple|most |presenter|ceremony|broadcast|reference|see also|external|wins by|statistic|breakdown|notes|juried|memoriam|performers|gallery|controvers|reception|trailer/i;

interface Group {
  category: string;
  entries: { deep: boolean; bold: boolean; text: string }[];
}

/** Every win and nomination of a ceremony's page, in its order. */
export function readCeremony(prize: PrizeName, text: string): CeremonyEntry[] {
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
  const start = (name: string) => {
    const category = categoryOf(prize, name);
    group = category ? { category, entries: [] } : null;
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
        /winner|nomin|categor|award|achievement|production|television/i.test(
          name,
        ) ||
        categoryOf(prize, name)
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
      const own = /\{\{Award category\|[^|]*\|(.+?)\}\}/i.exec(body);
      if (own) start(nameOf(own[1]!));
      else if (heads.length) start(heads[Math.min(cell, heads.length - 1)]!);
      else group = null;
      if (!own && body.startsWith("'''")) add(body, false);
    } else if (/^\{\{Award category/i.test(line)) {
      const own = /\{\{Award category\|[^|]*\|(.+?)\}\}/i.exec(line);
      if (own) start(nameOf(own[1]!));
    } else if (/^[*:]/.test(line)) {
      add(line.replace(/^[*:\s]+/, ''), /^[*:]{2}/.test(line));
    } else if (line.startsWith("'''")) add(line, false);
  }

  // «Monsters, Inc.» in quotes, without a link: the page links it elsewhere.
  const pages = new Map<string, string>();
  for (const g of groups) {
    for (const e of g.entries) {
      for (const part of namedIn(e.text)) {
        const link = LINK.exec(part);
        if (link) {
          const key = norm(link[2] ?? link[1]!);
          if (!pages.has(key)) pages.set(key, link[1]!.trim());
        }
      }
    }
  }
  return groups.flatMap(({ category, entries }) => {
    const marked = entries.some((e) => e.bold);
    const nested = entries.some((e) => e.deep);
    return entries.flatMap((e) => {
      const won = marked ? e.bold : winnersAlone || (nested && !e.deep);
      for (const part of namedIn(e.text)) {
        const link = LINK.exec(part);
        const name = link ? (link[2] ?? link[1]!) : part;
        const page = link ? link[1]!.trim() : pages.get(norm(part));
        if (page) return [{ won, category, page, name }];
      }
      // «'''[[Batman Beyond]]'''-[[Warner Bros. Animation]]»: a title without italics.
      const bare = LINK.exec(e.text);
      const page = bare && pages.get(norm(bare[2] ?? bare[1]!));
      return page ? [{ won, category, page, name: bare[2] ?? bare[1]! }] : [];
    });
  });
}
