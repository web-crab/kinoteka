import { expect, test, vi } from 'vitest';
import { titleKey } from './codec';
import {
  emmyCategory,
  gatherEmmys,
  nameIndex,
  numberedEmmys,
  packEmmys,
  readShow,
  unpackEmmys,
  type EmmyShow,
} from './emmys';

const item = (year: number, category: string, won = false, entrants = '') => `
<div class="nomination-item position-relative">
  <span class="nominee-badge${won ? ' winner-badge' : ''}">${won ? 'Winner' : 'Nominee'}</span>
  <h6><a href="https://www.televisionacademy.com/awards/nominees-winners/${year}/${category}">
    Some Award - ${year}</a></h6>
  <div class="entrants mb-0">${entrants}</div>
  <div class="show-name mb-0"><a href="/bios/not-a-nominee">Show</a></div>
</div>`;

const page = (title: string, ...items: string[]) =>
  `<title>${title} | Emmy Awards and Nominations | Television Academy</title>${items.join('')}`;

/** Строка title.basics. */
const line = (
  id: number,
  type: string,
  title: string,
  year: number,
  end = 0,
  genre = 'Drama',
) =>
  [`tt${id}`, type, title, title, '0', year, end || '\\N', '45', genre].join(
    '\t',
  );

const show = (
  title: string,
  ...entries: [number, string, boolean?][]
): EmmyShow => ({
  title,
  entries: entries.map(([year, category, won = false]) => ({
    year,
    category,
    won,
    bios: [],
  })),
});

/** Кому на IMDb достались награды: номера по порядку, и названия ненайденных. */
function numbers(s: EmmyShow, imdb: [string, number][]) {
  const names = nameIndex([s]);
  for (const [l, votes] of imdb) names.add(l, votes);
  const { entries, lost } = numberedEmmys([s], names.get);
  return [...entries.map((e) => e.imdb), ...lost.map((l) => l.title)];
}

test("a show's page: its title, each award with its year, the wins", () => {
  expect(
    readShow(
      page(
        'M*A*S*H &amp; Friends',
        item(1974, 'outstanding-comedy-series', true),
        item(1975, 'outstanding-comedy-series'),
      ),
    ),
  ).toEqual(
    show(
      'M*A*S*H & Friends',
      [1974, 'outstanding-comedy-series', true],
      [1975, 'outstanding-comedy-series'],
    ),
  );
  expect(readShow('<title>Just a moment…</title>')).toBeNull();
});

test('whose the award is: the links of its own block; a part played is no person', () => {
  const [entry] = readShow(
    page(
      'Fargo',
      item(
        2014,
        'outstanding-writing-for-a-miniseries',
        true,
        '<a href="/bios/noah-hawley">Noah Hawley</a>, <i>Writer</i> <a href="https://www.televisionacademy.com/bios/x-y">X &amp; Y</a>, as <i>Lorne Malvo</i>',
      ),
    ),
  )!.entries;
  expect(entry!.bios).toEqual([
    ['noah-hawley', 'Noah Hawley'],
    ['x-y', 'X & Y'],
  ]);
});

test('the many categories of the years come under a few names; an honor is no award', () => {
  const names = {
    'outstanding-drama-series': 'Сериал (драма)',
    'outstanding-variety-music-or-comedy-series': 'Развлекательная программа',
    'outstanding-limited-or-anthology-series': 'Мини-сериал',
    'outstanding-guest-actress-in-a-comedy-series': 'Гостевая женская роль',
    'outstanding-supporting-actor-in-a-drama-series':
      'Мужская роль второго плана',
    'outstanding-lead-actor-in-a-miniseries-or-a-movie': 'Мужская роль',
    'outstanding-directing-for-a-drama-series': 'Режиссёр',
    'outstanding-music-direction': 'Музыка',
    'outstanding-art-direction-for-a-series': 'Работа художника',
    'outstanding-sound-editing-for-a-series': 'Монтаж звука',
    'outstanding-single-camera-picture-editing-for-a-drama-series': 'Монтаж',
    'governors-award': 'Особая награда',
    'television-academy-honors': null,
    'outstanding-commercial': null,
  };
  expect(
    Object.fromEntries(Object.keys(names).map((c) => [c, emmyCategory(c)])),
  ).toEqual(names);
});

test('namesakes: who was on air in the year of the ceremony, then who has more votes', () => {
  const drama = 'outstanding-drama-series';
  const galactica: [string, number][] = [
    [line(1, 'tvSeries', 'Battlestar Galactica', 1978, 1979), 10],
    [line(2, 'tvSeries', 'Battlestar Galactica', 2004, 2009), 1000],
    [line(3, 'tvSeries', 'Battlestar Galactica', 2030), 9999],
  ];
  expect(
    numbers(
      show('Battlestar Galactica', [1979, drama], [2006, drama]),
      galactica,
    ),
  ).toEqual([1, 2]);
  // Сериальная категория — сериалу, хотя у фильма голосов больше.
  expect(
    numbers(show('Fargo', [2014, drama]), [
      [line(1, 'movie', 'Fargo', 2013), 9999],
      [line(2, 'tvSeries', 'Fargo', 2014, 2024), 10],
    ]),
  ).toEqual([2]);
  // «Жанна д'Арк»: мини-сериал и фильм Бессона одного года.
  expect(
    numbers(show('Joan of Arc', [1999, 'outstanding-miniseries']), [
      [line(1, 'movie', 'Joan of Arc', 1999), 9999],
      [line(2, 'tvMiniSeries', 'Joan of Arc', 1999), 10],
    ]),
  ).toEqual([2]);
});

test('a season of an anthology is its series; a show about a series is not', () => {
  const imdb: [string, number][] = [
    [line(1, 'tvSeries', 'American Crime Story', 2016), 100],
    [line(2, 'tvSeries', 'Game of Thrones', 2011, 2019), 100],
  ];
  expect(
    numbers(
      show('The Assassination Of Gianni Versace: American Crime Story', [
        2018,
        'outstanding-limited-or-anthology-series',
      ]),
      imdb,
    ),
  ).toEqual([1]);
  expect(
    numbers(
      show('Game of Thrones: The Last Watch', [
        2019,
        'outstanding-documentary-or-nonfiction-special',
      ]),
      imdb,
    ),
  ).toEqual(['Game of Thrones: The Last Watch']);
});

test('an article, accents and signs do not tell names apart', () => {
  const c = 'outstanding-drama-series';
  expect(
    numbers(show('Shōgun', [2024, c]), [
      [line(1, 'tvSeries', 'Shogun', 2024), 1],
    ]),
  ).toEqual([1]);
  expect(
    numbers(show('Marvelous Mrs Maisel', [2018, c]), [
      [line(1, 'tvSeries', 'The Marvelous Mrs. Maisel', 2017, 2023), 1],
    ]),
  ).toEqual([1]);
});

test('the series itself first, then the roles, then the crafts', () => {
  const s = show(
    'Fargo',
    [2014, 'outstanding-casting-for-a-series'],
    [2014, 'outstanding-lead-actor-in-a-drama-series'],
    [2014, 'outstanding-drama-series'],
  );
  const names = nameIndex([s]);
  names.add(line(1, 'tvSeries', 'Fargo', 2014), 1);
  expect(numberedEmmys([s], names.get).entries.map((e) => e.category)).toEqual([
    'Сериал (драма)',
    'Мужская роль',
    'Подбор актёров',
  ]);
});

test("the academy's additions to a name: the network, the host, the author", () => {
  const c = 'outstanding-drama-series';
  const cases: [string, string][] = [
    ['Columbo NBC Sunday Mystery Movie', 'Columbo'],
    ['Upstairs, Downstairs Masterpiece Theatre', 'Upstairs, Downstairs'],
    ['Hamlet Hallmark Hall of Fa', 'Hamlet'],
    ['The Daily Show With Jon Stewart', 'The Daily Show'],
    ["Marvel's Daredevil", 'Daredevil'],
    ['Steven Spielberg Presents Taken', 'Taken'],
    ['Love, Death + Robots', 'Love, Death & Robots'],
    ['Married...With Children', 'Married... with Children'],
    ['McMillion$', 'McMillions'],
    ['The Jack Benny Show', 'The Jack Benny Program'],
  ];
  for (const [academy, imdb] of cases) {
    expect(
      numbers(show(academy, [2001, c]), [[line(1, 'tvSeries', imdb, 2000), 1]]),
    ).toEqual([1]);
  }
});

test('a short is the last of the namesakes; a documentary category is a documentary`s', () => {
  const imdb: [string, number][] = [
    [line(1, 'short', 'The War', 2007, 0, 'Documentary'), 9999],
    [line(2, 'movie', 'War', 2007), 9999],
    [line(3, 'tvMiniSeries', 'The War', 2007, 2007, 'Documentary'), 5],
  ];
  const c = 'outstanding-directing-for-nonfiction-programming';
  expect(numbers(show('The War', [2008, c]), imdb)).toEqual([3]);
});

test('linked by hand: a season with a TMDB title of its own, a sequel inside its series', () => {
  const c = 'outstanding-drama-series';
  const link = (title: string) =>
    numberedEmmys([show(title, [2023, c])], () => []).entries.map(
      (e) => e.link && titleKey(e.link),
    );
  expect(link('Dahmer - Monster: The Jeffrey Dahmer Story')).toEqual([
    't113988',
  ]);
  expect(link('Prime Suspect 3 (Mystery!)')).toEqual(['t2583']);
  expect(link('24: Redemption')).toEqual(['t1973']);
  expect(link('Some Other Series')).toEqual([]);
});

test('the file keeps the shows; one of another shape gives none', () => {
  const shows = new Map([
    ['fargo', show('Fargo', [2014, 'a', true], [2015, 'b'])],
  ]);
  shows.get('fargo')!.entries[1]!.bios = [['x-y', 'X Y']];
  expect(unpackEmmys(JSON.parse(JSON.stringify(packEmmys(shows))))).toEqual(
    shows,
  );
  expect(unpackEmmys(null).size).toBe(0);
  // Собранный до людей: собирается заново.
  expect(unpackEmmys({ v: 1, cats: [], shows: { a: ['A', []] } }).size).toBe(0);
});

test('without the file every show of the site is asked, with it the nominees of two years alone', async () => {
  const base = 'https://www.televisionacademy.com';
  const site: Record<string, string> = {
    '/sitemap.xml': `<loc>${base}/sitemap_1.xml</loc>`,
    '/sitemap_1.xml': `<loc>${base}/shows/fargo</loc><loc>${base}/shows/mash</loc>`,
    '/awards/nominees-winners/2025': `<a href="${base}/awards/nominees-winners/2025/drama">`,
    '/awards/nominees-winners/2025/drama': '<a href="/shows/fargo">',
    '/shows/fargo': page('Fargo', item(2025, 'outstanding-drama-series')),
    '/shows/mash': page('M*A*S*H', item(1974, 'outstanding-comedy-series')),
  };
  const send = vi.fn<typeof fetch>(async (url) => {
    const body = site[String(url).slice(base.length)];
    return new Response(body ?? '', { status: body ? 200 : 404 });
  });
  const wait = async () => {};
  const all = await gatherEmmys(new Map(), 2026, send, wait);
  expect([...all.keys()]).toEqual(['fargo', 'mash']);
  send.mockClear();
  const next = await gatherEmmys(
    new Map([['mash', all.get('mash')!]]),
    2026,
    send,
    wait,
  );
  expect([...next.keys()]).toEqual(['mash', 'fargo']);
  expect(send.mock.calls.map(([url]) => String(url))).not.toContain(
    `${base}/shows/mash`,
  );
});

test('a site of another shape is a failure, not «no new nominees»', async () => {
  const send: typeof fetch = async () => new Response('<main>New look</main>');
  await expect(
    gatherEmmys(new Map(), 2026, send, async () => {}),
  ).rejects.toThrow('Телеакадемия');
});
