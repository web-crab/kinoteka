import { expect, test } from 'vitest';
import { readCeremony } from './ceremonies';
import { oscarCategory, oscarPages } from './oscars';

const read = (text: string) =>
  readCeremony(text, oscarCategory).map(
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

test('the pages of every ceremony up to the year', () => {
  expect(oscarPages(2026).at(-1)).toBe('98th Academy Awards');
  expect(oscarPages(2026)[0]).toBe('1st Academy Awards');
});
