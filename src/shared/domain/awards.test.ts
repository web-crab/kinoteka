import { expect, it } from 'vitest';
import { toAward, toAwards } from './awards';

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
  expect(awards?.list.map((a) => a.name)).toEqual(['oscar', 'globe']);
  expect(
    toAwards([toAward('oscar', false, 2), toAward('globe', false, 3)]),
  ).toMatchObject({
    won: false,
    count: 5,
    text: 'номинации: Оскар 2, Золотой глобус 3',
  });
  expect(toAwards([])).toBeNull();
});
