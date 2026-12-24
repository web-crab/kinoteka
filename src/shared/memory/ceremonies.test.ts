import { expect, test } from 'vitest';
import { categoryOf, ceremonyPages, readCeremony } from './ceremonies';

const read = (prize: 'globe' | 'annie', text: string) =>
  readCeremony(prize, text).map(
    (e) => `${e.won ? '+' : '-'} ${e.category}: ${e.page}`,
  );

test('cells with their category: the bold is the winner; a person, then the film', () => {
  expect(
    read(
      'globe',
      `{{Infobox
| best_film_drama = ''[[Oppenheimer (film)|Oppenheimer]]''
}}
==Winners and nominees==
[[File:A.jpg|thumb|[[Cillian Murphy]]]]
{| class="wikitable"
|-
| valign="top"| {{Award category|#F9EFAA|[[Golden Globe Award for Best Motion Picture – Drama|Best Motion Picture – Drama]]}}
* '''''[[Oppenheimer (film)|Oppenheimer]]'''''<ref>x</ref>
** ''[[Anatomy of a Fall]]''
| valign="top"| {{Award category|#F9EFAA|[[Golden Globe Award for Best Director|Best Director]]}}
* '''[[Christopher Nolan]] – ''[[Oppenheimer (film)|Oppenheimer]]'''''
** [[Bradley Cooper]] – ''[[Maestro (2023 film)|Maestro]]''
|}
===Films with multiple wins===
{| class="wikitable"
! Wins !! Film
|-
| 5 || ''[[Oppenheimer (film)|Oppenheimer]]''
|}
===Television===
{| class="wikitable"
| valign="top"| {{Award category|#F9EFAA|[[Golden Globe Award for Best Television Series – Drama|Best Television Series – Drama]]}}
* '''''[[Succession (TV series)|Succession]]'' ([[HBO]])'''
|}`,
    ),
  ).toEqual([
    '+ Фильм (драма): Oppenheimer (film)',
    '- Фильм (драма): Anatomy of a Fall',
    '+ Режиссёр: Oppenheimer (film)',
    '- Режиссёр: Maestro (2023 film)',
    '+ Сериал (драма): Succession (TV series)',
  ]);
});

test('a part of another section stays out with it', () => {
  expect(
    read(
      'globe',
      `==Winners==
===[[Golden Globe Award for Best Director|Best Director]]===
*[[Elia Kazan]] – ''[[Pinky (film)|Pinky]]''
==Award breakdown==
===Film===
* 5: ''[[Doctor Zhivago (film)|Doctor Zhivago]]''`,
    ),
  ).toEqual(['+ Режиссёр: Pinky (film)']);
});

test('a row of headings over a row of cells; a heading over two; the winner in the cell itself', () => {
  expect(
    read(
      'globe',
      `==Winners and nominees==
{| class=wikitable
! colspan="2" |Best Motion Picture
|-
! style="width:50%;" | Drama
! style="width:50%;" | Musical or Comedy
|-
| valign="top" |''' ''[[Babel (film)|Babel]]'''''
* ''[[The Departed]]''
| valign="top" |
*'''''[[Dreamgirls (film)|Dreamgirls]]'''''
*''[[Borat]]''
|}`,
    ),
  ).toEqual([
    '+ Фильм (драма): Babel (film)',
    '- Фильм (драма): The Departed',
    '+ Фильм (комедия или мюзикл): Dreamgirls (film)',
    '- Фильм (комедия или мюзикл): Borat',
  ]);
});

test('a page of winners alone marks nobody', () => {
  expect(
    read(
      'globe',
      `==Winners==
===[[Golden Globe Award for Best Motion Picture – Drama|Best Picture]]===
*''[[Gentleman's Agreement]]'' directed by [[Elia Kazan]]
===[[Golden Globe Award for Best Director|Best Director]]===
*[[Elia Kazan]] – ''[[Gentleman's Agreement]]''`,
    ),
  ).toEqual([
    "+ Фильм (драма): Gentleman's Agreement",
    "+ Режиссёр: Gentleman's Agreement",
  ]);
});

test('a song in quotes with a link of its own: the film in italics is the title', () => {
  expect(
    read(
      'globe',
      `==Winners and nominees==
===[[Golden Globe Award for Best Original Song|Best Original Song]]===
* '''"[[My Heart Will Go On]]" by [[Céline Dion]] &ndash; ''[[Titanic (1997 film)|Titanic]]'''''`,
    ),
  ).toEqual(['+ Песня: Titanic (1997 film)']);
});

test('Annie: the studio is not the title; a title named without a link is found by its link', () => {
  expect(
    read(
      'annie',
      `==Production nominees==
===Best Animated Feature===
'''''[[Monsters, Inc.]]'' – [[Pixar]]'''
* ''[[Ice Age (2002 film)|Ice Age]]'' – [[Blue Sky Studios]]
===Character Animation===
'''Doug Sweetland – "Monsters, Inc."'''
* Someone – "Nobody Knows"`,
    ),
  ).toEqual([
    '+ Анимационный фильм: Monsters, Inc.',
    '- Анимационный фильм: Ice Age (2002 film)',
    '+ Анимация персонажей: Monsters, Inc.',
  ]);
});

test('a category in Russian; null for what is not a category', () => {
  expect(
    categoryOf(
      'globe',
      'Golden Globe Award for Best Actor – Motion Picture Drama',
    ),
  ).toBe('Мужская роль (драма)');
  expect(categoryOf('annie', 'Writing in a Feature Production')).toBe(
    'Сценарий',
  );
  expect(categoryOf('annie', 'Winsor McCay Award')).toBeNull();
});

test('the pages of every ceremony up to the year', () => {
  expect(ceremonyPages('globe', 2026).at(-1)).toBe('83rd Golden Globe Awards');
  expect(ceremonyPages('annie', 2026)[0]).toBe('20th Annie Awards');
  expect(ceremonyPages('annie', 2026).at(-1)).toBe('53rd Annie Awards');
  expect(ceremonyPages('globe', 2026)[10]).toBe('11th Golden Globe Awards');
});
