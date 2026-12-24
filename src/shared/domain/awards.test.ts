import { expect, it } from 'vitest';
import { toAward, toAwards } from './awards';

it('the prizes together: the wins of all; nominations only when nothing was won', () => {
  const awards = toAwards([
    toAward('oscar', true, 7),
    toAward('globe', true, 5),
    toAward('annie', false, 3),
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
    toAward('annie', true, 2),
  ]);
  expect(awards?.list.map((a) => a.name)).toEqual(['globe', 'annie', 'oscar']);
});
