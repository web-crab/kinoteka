// Люди «Эмми» → номера IMDb. У академии человек — страница с именем, номера там нет: он
// находится среди тёзок IMDb (набор name.basics) по работам, за которые его номинировали.
// Без импортов с путями сайта: Node запускает этот файл как есть.
import type { EmmyPrize } from './emmys.ts';
import { nameKey, own } from './names.ts';

/**
 * Чьи награды храним: актёров, режиссёров, сценаристов и композиторов, зато все, и
 * продюсерские. Монтажёров и осветителей в каталоге не открывают, а людей вчетверо больше.
 */
const KNOWN_FOR =
  /actor|actress|performer|directing|writing|music-composition|music-and-lyrics/;

/** Академия → IMDb, где имя другое. */
const ALIASES: Record<string, string> = {
  'beatrice arthur': 'bea arthur',
  'patty duke astin': 'patty duke',
  'ed sherin': 'edwin sherin',
  'fred de cordova': 'frederick de cordova',
  'sanford frank': 'sandy frank',
  'liz sarnoff': 'elizabeth sarnoff',
  'kerri kenney silver': 'kerri kenney',
  'roseanne arnold': 'roseanne barr',
  'joe weisberg': 'joseph weisberg',
  'franklin schaffner': 'franklin j schaffner',
  'frederic march': 'fredric march',
  'bea benedaret': 'bea benaderet',
  'meredith baxter birney': 'meredith baxter',
  'richard dahm': 'rich dahm',
  'lee shallat': 'lee shallat chemel',
  'lee you mi': 'lee yoo mi',
  'jill soloway': 'joey soloway',
  'william finkelstein': 'william m finkelstein',
};

/**
 * Страница академии → номера IMDb: имя другое или тёзок не развести. Братья Даффер у неё —
 * одна страница.
 */
const BY_HAND: Record<string, readonly number[]> = {
  'duffer-brothers': [1819972, 1819973],
  'shawn-carter': [419650],
  'beyoncc3a9-knowles-carter': [461498],
  'stephen-colbert': [170306],
  'stephen-t-colbert': [170306],
  'niecy-nash': [621788],
  'mos-def': [80049],
  'al-yankovic': [946148],
  'ahmir-questlove-thompson': [859821],
  'roseanne-barr': [1683],
  'andrea-martin': [551908],
  'bowen-yang': [6299248],
  'kevin-hart': [366389],
  'jon-favreau': [269463],
  'david-cross': [189144],
  'kate-burton': [123632],
  'mary-martin': [552756],
  'ben-schwartz': [2355635],
  'toby-jones': [429363],
  'dave-thomas': [858686],
  'david-foster': [287757],
};

/** Первые номера IMDb раздавала сама, известным. */
const FAMOUS = 10_000;

/** Имя для сравнения: без титула, гильдии и «(as …)». */
export function personKey(name: string): string {
  const key = nameKey(
    name
      .replace(/\s*\(.*$/, '')
      .replace(/^(Dame|Sir)\s+/i, '')
      .replace(
        /,?\s+(ACE|A\.C\.E\.?|ASC|A\.S\.C\.?|CSA|CAS|MPSE|Ph\.?\s?D\.?)$/i,
        '',
      ),
  );
  return ALIASES[key] ?? key;
}

/** Тёзка из IMDb. */
export interface Namesake {
  imdb: number;
  professions: readonly string[];
  /** Номера самых известных работ, до четырёх. */
  works: readonly number[];
}

// В наборе пятнадцать миллионов имён; у почти всех ключ — само имя строчными.
const PLAIN = /^(?!(?:the|a|an|mister) )[a-z]+(?: [a-z]+)*$/;

/** Строки name.basics с нужными именами. */
export function peopleIndex(names: Iterable<string>) {
  const wanted = new Set([...names].map(personKey));
  const index = new Map<string, Namesake[]>();
  return {
    add(line: string) {
      const start = line.indexOf('\t') + 1;
      const name = line.slice(start, line.indexOf('\t', start));
      const lower = name.toLowerCase();
      const key = PLAIN.test(lower) ? lower : nameKey(name);
      if (!wanted.has(key)) return;
      const [id = '', , , , professions = '', works = ''] = line.split('\t');
      const imdb = Number(/^nm(\d+)$/.exec(id)?.[1]);
      if (!imdb) return;
      const namesake: Namesake = {
        imdb,
        professions: professions === '\\N' ? [] : own(professions.split(',')),
        works: [...works.matchAll(/tt(\d+)/g)].map((m) => Number(m[1])),
      };
      // Пустая запись: ни работ, ни профессии.
      if (!namesake.professions.length && !namesake.works.length) return;
      const same = index.get(key);
      if (same) same.push(namesake);
      else index.set(own(key), [namesake]);
    },
    get: (key: string): readonly Namesake[] => index.get(key) ?? [],
  };
}

const TRADES: [RegExp, string[]][] = [
  [/actor|actress|performer/, ['actor', 'actress']],
  [/directing/, ['director']],
  [/writing/, ['writer']],
  [/music/, ['composer', 'music_department', 'soundtrack']],
];

/** Единственный, кто подходит; null — таких нет или несколько. */
const only = (list: readonly Namesake[]) =>
  list.length === 1 ? list[0]!.imdb : null;

/**
 * Страница человека у академии → номера IMDb (один, у братьев Даффер два). Тёзок разводит
 * по очереди: известен этой работой, и профессия та же; ранний номер, и профессия та же; есть
 * среди людей «Оскара» и «Глобуса» (`awarded`); известен этой работой; один такой на IMDb;
 * один с нужной профессией и полным списком известных работ. Не развело — человека нет.
 */
export function findPeople(
  prizes: readonly EmmyPrize[],
  namesakes: (key: string) => readonly Namesake[],
  awarded: ReadonlySet<number>,
): {
  found: Map<string, readonly number[]>;
  lost: { name: string; count: number }[];
} {
  const all = new Map<
    string,
    { name: string; works: Set<number>; slugs: Set<string>; count: number }
  >();
  for (const { imdb, slug, bios } of prizes) {
    for (const [bio, name] of bios) {
      let p = all.get(bio);
      if (!p) {
        p = { name, works: new Set(), slugs: new Set(), count: 0 };
        all.set(bio, p);
      }
      if (imdb) p.works.add(imdb);
      p.slugs.add(slug);
      p.count++;
    }
  }
  const found = new Map<string, readonly number[]>();
  const lost: { name: string; count: number }[] = [];
  for (const [bio, { name, works, slugs, count }] of all) {
    const known = BY_HAND[bio];
    if (known) {
      found.set(bio, known);
      continue;
    }
    const own = [...slugs].filter((s) => KNOWN_FOR.test(s));
    if (!own.length) continue;
    const list = namesakes(personKey(name));
    const trades = new Set(
      TRADES.flatMap(([is, jobs]) => (own.some((s) => is.test(s)) ? jobs : [])),
    );
    const inTrade = (n: Namesake) => n.professions.some((p) => trades.has(p));
    const byWork = (n: Namesake) => n.works.some((w) => works.has(w));
    const imdb =
      only(list.filter((n) => byWork(n) && inTrade(n))) ??
      only(list.filter((n) => n.imdb < FAMOUS && inTrade(n))) ??
      only(list.filter((n) => awarded.has(n.imdb))) ??
      only(list.filter(byWork)) ??
      only(list) ??
      only(list.filter((n) => n.works.length === 4 && inTrade(n)));
    if (imdb) found.set(bio, [imdb]);
    else lost.push({ name, count });
  }
  return { found, lost };
}
