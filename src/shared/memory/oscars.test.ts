import { expect, test, vi } from 'vitest';
import { readCeremony } from './ceremonies';
import {
  gatherOscars,
  oscarCategory,
  oscarCeremonies,
  readOscars,
} from './oscars';

const read = (text: string) =>
  readCeremony(text, { categoryOf: oscarCategory, boldAlone: true }).map(
    (e) => `${e.won ? '+' : '-'} ${e.category}: ${e.page}`,
  );

test('a ceremony page: a prize, two nominees of one film, a song by its film', () => {
  expect(
    read(
      `==Winners and nominees==
{| class=wikitable
| valign="top" |
{{Award category|#F9EFAA|[[Academy Award for Best Supporting Actor|Best Actor in a Supporting Role]]}}
* '''[[Robert De Niro]]&nbsp;– ''[[The Godfather Part II]]'' as Vito Corleone'''{{double-dagger}}
** [[Michael V. Gazzo]]&nbsp;– ''[[The Godfather Part II]]'' as Frankie Pentangeli
| valign="top" |
{{Award category|#F9EFAA|[[Academy Award for Best Original Song|Best Music (Original Song)]]}}
* '''"[[City of Stars]]" from ''[[La La Land]]''&nbsp;– Music by [[Justin Hurwitz]]'''
|}
===Multiple nominations and awards===
* 6: ''[[La La Land]]''`,
    ),
  ).toEqual([
    '+ Мужская роль второго плана: The Godfather Part II',
    '- Мужская роль второго плана: The Godfather Part II',
    '+ Песня: La La Land',
  ]);
});

test('honorary and special awards have no nominees: each is won', () => {
  expect(
    read(
      `==Awards==
===Academy Honorary Awards===
* To ''[[Rashomon]]'' - voted the most outstanding foreign language film.
* To [[Gene Kelly]] in appreciation of his versatility.
===Special Achievement Award===
* ''[[RoboCop]]'' – [[Stephen Hunter Flick|Stephen Flick]].
===Irving G. Thalberg Memorial Award===
* [[Arthur Freed]], ''[[Gigi (1958 film)|Gigi]]''`,
    ),
  ).toEqual(['+ Особая награда: Rashomon', '+ Особая награда: RoboCop']);
});

test('the special awards under their headings of every kind; a revoked one is out', () => {
  expect(
    read(
      `==Awards==
===Non-competitive awards===
;Special Achievement Award
* To [[Ben Burtt]] for the voices in ''[[Star Wars (film)|Star Wars]]''.
=== [[Special Achievement Academy Award|Special Achievement Award]] ===
* To [[Richard Williams]] for ''[[Who Framed Roger Rabbit]]''.
===Special Foreign Language Film Award===
* To ''[[Bicycle Thieves]]'' ([[Italy]])
{| class=wikitable
| {{Award category|#F9EFAA|[[Academy Award for Best Original Score|Best Music]]}}
* '''''[[Limelight (1952 film)|Limelight]]'''''
** <s>''[[The Godfather]]'' – [[Nino Rota]]</s> (nomination revoked)
|}`,
    ),
  ).toEqual([
    '+ Особая награда: Star Wars (film)',
    '+ Особая награда: Who Framed Roger Rabbit',
    '+ Особая награда: Bicycle Thieves',
    '+ Музыка: Limelight (1952 film)',
  ]);
});

test('a category in Russian by its page and its words', () => {
  const cases: [string, string | null][] = [
    ['Academy Award for Best Picture / Outstanding Production', 'Фильм'],
    ['Academy Award for Best Picture / Best Motion Picture', 'Фильм'],
    ['Best Unique and Artistic Picture', 'Художественный фильм'],
    ['Academy Award for Best Director / Best Directing', 'Режиссёр'],
    ['Academy Award for Best Assistant Director', 'Ассистент режиссёра'],
    ['Academy Award for Best Dance Direction', 'Хореография'],
    ['Academy Award for Best Actor', 'Мужская роль'],
    ['Academy Award for Best Supporting Actress', 'Женская роль второго плана'],
    [
      'Academy Award for Best Adapted Screenplay / Best Writing (Screenplay Based on Material from Another Medium)',
      'Адаптированный сценарий',
    ],
    ['Academy Award for Best Original Screenplay', 'Оригинальный сценарий'],
    ['Academy Award for Best Story / Best Original Story', 'Сюжет'],
    [
      'Academy Award for Best Sound / Best Sound Effects Editing',
      'Монтаж звука',
    ],
    ['Academy Award for Best Sound Mixing / Best Sound', 'Звук'],
    ['Academy Award for Best Film Editing', 'Монтаж'],
    [
      'Academy Award for Best Original Score / Best Music (Original Song Score)',
      'Музыка',
    ],
    ['Academy Award for Best Original Song / Best Music (Song)', 'Песня'],
    ['Academy Award for Best Production Design', 'Работа художника'],
    [
      'Academy Award for Best Animated Short Film / Best Short Subject (Cartoon)',
      'Анимационный короткометражный фильм',
    ],
    ['Academy Award for Best Animated Feature', 'Анимационный фильм'],
    [
      'Academy Award for Best Documentary (Short Subject)',
      'Документальный короткометражный фильм',
    ],
    [
      'List of submissions to the 40th Academy Awards for Best Foreign Language Film',
      'Фильм на иностранном языке',
    ],
    ['Jean Hersholt Humanitarian Award', null],
    ['Winners and nominees', null],
  ];
  expect(cases.map(([name]) => oscarCategory(name))).toEqual(
    cases.map(([, category]) => category),
  );
});

test('the pages of every ceremony up to the year; the first were not a year apart', () => {
  const all = oscarCeremonies(2026);
  expect(all.at(-1)).toEqual({ page: '98th Academy Awards', year: 2026 });
  expect(all.slice(0, 6).map((c) => c.year)).toEqual([
    1929, 1930, 1930, 1931, 1932, 1934,
  ]);
});

const TABLE = [
  'Ceremony\tYear\tClass\tCanonicalCategory\tCategory\tFilm\tFilmId\tName\tNominees\tNomineeIds\tWinner\tDetail\tNote\tCitation',
  '1\t1927/28\tActing\tACTOR IN A LEADING ROLE\tACTOR\tA|B\ttt0000001|tt0000002\tX\tX\tnm0000005\tTrue\t\t\t',
  '80\t2007\tDirecting\tDIRECTING\tDIRECTING\tC\ttt0000003\tX and Y\tX|Y\tnm0000006|nm0000007\t\t\t\t',
  '79\t2006\tSpecial\tHONORARY AWARD\tHONORARY AWARD\t\t\t\tE\tnm0000008\tTrue\t\t\tTo E',
  '79\t2006\tSpecial\tGORDON E. SAWYER AWARD\tx\t\t\t\tF\tnm0000009\tTrue',
  '79\t2006\tSciTech\tSCIENTIFIC AND TECHNICAL AWARD\tx\t\t\t\tG\t?\tTrue',
].join('\n');

test('the table: each film its prize, a person one for two films, an honorary one without a film', () => {
  expect(readOscars(TABLE)).toEqual({
    ceremonies: 80,
    entries: [
      { imdb: 1, won: true, category: 'Мужская роль', year: 1929, people: [5] },
      { imdb: 2, won: true, category: 'Мужская роль', year: 1929 },
      { imdb: 3, won: false, category: 'Режиссёр', year: 2008, people: [6, 7] },
      { won: true, category: 'Почётная награда', year: 2007, people: [8] },
    ],
  });
});

test('only the ceremonies the table lacks are asked of the Wikipedia; it fails, the table stays', async () => {
  const asked: string[] = [];
  const send = vi.fn<typeof fetch>(async (url) => {
    asked.push(String(url));
    return String(url).includes('oscar_data')
      ? new Response(TABLE)
      : new Response('', { status: 500 });
  });
  vi.useFakeTimers();
  const full = gatherOscars(2008, send);
  await vi.runAllTimersAsync();
  expect((await full).entries).toHaveLength(4);
  expect(asked).toHaveLength(1);
  const next = gatherOscars(2009, send);
  await vi.runAllTimersAsync();
  expect((await next).entries).toHaveLength(4);
  expect(new URL(asked.at(-1)!).searchParams.get('titles')).toBe(
    '81st Academy Awards',
  );
  vi.useRealTimers();
});
