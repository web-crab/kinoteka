import { expect, test } from 'vitest';
import { findPeople, peopleIndex } from './emmyPeople';
import type { EmmyPrize } from './emmys';

const prize = (
  name: string,
  slug = 'outstanding-lead-actor-in-a-drama-series',
  imdb?: number,
): EmmyPrize => ({
  won: true,
  category: '',
  slug,
  bios: [['page', name]],
  ...(imdb && { imdb }),
});

/** Строка name.basics. */
const line = (nm: number, name: string, professions = '', works = '') =>
  [`nm${nm}`, name, '\\N', '\\N', professions || '\\N', works || '\\N'].join(
    '\t',
  );

/** Кем оказался номинант; undefined — тёзок не развести. */
function who(p: EmmyPrize, imdb: string[], awarded: number[] = []) {
  const people = peopleIndex([p.bios[0]![1]]);
  imdb.forEach(people.add);
  return findPeople([p], people.get, new Set(awarded)).found.get('page')?.[0];
}

const FULL = 'tt1,tt2,tt3,tt4';

test('a namesake by the nominated work, then by an Oscar or a Globe, then by the trade', () => {
  const both = [
    line(20001, 'John Smith', 'actor', 'tt77'),
    line(20002, 'John Smith', 'editor', FULL),
    line(20003, 'John Smith', 'actor', FULL),
  ];
  expect(who(prize('John Smith', undefined, 77), both)).toBe(20001);
  expect(who(prize('John Smith'), both, [20002])).toBe(20002);
  expect(who(prize('John Smith'), both)).toBe(20003);
  expect(
    who(prize('John Smith'), [
      ...both,
      line(20004, 'John Smith', 'actor', FULL),
    ]),
  ).toBeUndefined();
});

test("IMDb's first numbers are the famous: before the work, but only of the same trade", () => {
  const list = [
    line(56, 'Paul Newman', 'actor', FULL),
    line(20001, 'Paul Newman', 'editor', 'tt77'),
  ];
  expect(who(prize('Paul Newman', undefined, 77), list)).toBe(56);
  expect(
    who(prize('Paul Newman', 'outstanding-writing-for-a-series', 77), list),
  ).toBe(20001);
});

test('a title, a guild and accents do not tell names apart; an empty record is nobody', () => {
  const only = (academy: string, imdb: string) =>
    who(prize(academy), [line(20001, imdb, 'actor', 'tt1'), line(20002, imdb)]);
  expect(only('Dame Maggie Smith', 'Maggie Smith')).toBe(20001);
  expect(only('Penelope Cruz, ACE', 'Penélope Cruz')).toBe(20001);
  expect(only('Beatrice Arthur', 'Bea Arthur')).toBe(20001);
});

test('those of the crafts alone are left out; one of the known trades keeps all', () => {
  const list = [line(20001, 'John Smith', 'editor', FULL)];
  expect(
    who(prize('John Smith', 'outstanding-picture-editing'), list),
  ).toBeUndefined();
  expect(
    who(prize('John Smith', 'outstanding-directing-for-a-series'), list),
  ).toBe(20001);
});
