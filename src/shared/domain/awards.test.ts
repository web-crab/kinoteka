import { expect, it } from 'vitest';
import { toAward, toAwards, withCategories } from './awards';

it('the prizes together: the wins of all; nominations only when nothing was won', () => {
  const awards = toAwards([
    toAward('oscar', true, 7),
    toAward('globe', true, 5),
    toAward('emmy', false, 3),
  ]);
  expect(awards).toMatchObject({
    won: true,
    count: 12,
    text: 'Оскар 7, Золотой глобус 5',
  });
  expect(awards?.list).toHaveLength(3);
  expect(
    toAwards([toAward('oscar', false, 2), toAward('globe', false, 3)]),
  ).toMatchObject({
    won: false,
    count: 5,
    text: 'номинации: Оскар 2, Золотой глобус 3',
  });
  expect(toAwards([])).toBeNull();
});

it('the prizes won stand before the ones only nominated for, else in their order', () => {
  const awards = toAwards([
    toAward('oscar', false, 1),
    toAward('globe', true, 1),
    toAward('emmy', true, 2),
  ]);
  expect(awards?.list.map((a) => a.name)).toEqual(['globe', 'emmy', 'oscar']);
});

it('categories newer than the count: a win they know makes the prize won', () => {
  const categories = { wins: ['Фильм'], noms: ['Режиссура', 'Сценарий'] };
  // Память собрана до церемонии: одни номинации.
  expect(
    withCategories('oscar', toAward('oscar', false, 3), categories),
  ).toEqual({ name: 'oscar', won: true, count: 1, categories });
  // Победа уже известна: число — из памяти.
  expect(
    withCategories('oscar', toAward('oscar', true, 2), categories),
  ).toEqual({ name: 'oscar', won: true, count: 2, categories });
});

it('categories without a count give it; nothing found gives no prize', () => {
  const noms = { wins: [], noms: ['Режиссура', 'Сценарий'] };
  expect(withCategories('oscar', undefined, noms)).toEqual({
    name: 'oscar',
    won: false,
    count: 2,
    categories: noms,
  });
  const none = { wins: [], noms: [] };
  expect(withCategories('oscar', undefined, none)).toBeUndefined();
  expect(withCategories('oscar', undefined, undefined)).toBeUndefined();
  // Ответа ещё нет или он пуст: награда из памяти остаётся.
  const known = toAward('oscar', false, 3);
  expect(withCategories('oscar', known, undefined)).toEqual(known);
  expect(withCategories('oscar', known, none)).toMatchObject(known);
});
