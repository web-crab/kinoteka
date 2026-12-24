import { expect, test } from 'vitest';
import { categoryOf, ceremonyPages, readCeremony } from './ceremonies';

const read = (text: string) =>
  readCeremony(text).map(
    (e) => `${e.won ? '+' : '-'} ${e.category}: ${e.page}`,
  );

test('cells with their category: the bold is the winner; a person, then the film', () => {
  expect(
    read(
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
      `==Winners and nominees==
===[[Golden Globe Award for Best Original Song|Best Original Song]]===
* '''"[[My Heart Will Go On]]" by [[Céline Dion]] &ndash; ''[[Titanic (1997 film)|Titanic]]'''''`,
    ),
  ).toEqual(['+ Песня: Titanic (1997 film)']);
});

test('a category in Russian; null for what is not a category', () => {
  expect(
    categoryOf('Golden Globe Award for Best Actor – Motion Picture Drama'),
  ).toBe('Мужская роль (драма)');
  expect(categoryOf('Cecil B. DeMille Award')).toBeNull();
});

test('the pages of every ceremony up to the year', () => {
  expect(ceremonyPages(2026).at(-1)).toBe('83rd Golden Globe Awards');
  expect(ceremonyPages(2026)[10]).toBe('11th Golden Globe Awards');
});
