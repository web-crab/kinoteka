import { expect, it } from 'vitest';
import {
  categoryLines,
  personLaurels,
  toAward,
  toAwards,
  type PersonAward,
} from './awards';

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

it("a person's awards one by one count as a title's: the wins of all the prizes, or the nominations", () => {
  const award = (name: PersonAward['name'], won: boolean): PersonAward => ({
    name,
    won,
    year: 2000,
    category: 'Режиссёр',
    work: null,
  });
  const lost = [award('oscar', false), award('oscar', false)];
  expect(
    personLaurels([award('globe', true), award('oscar', true), ...lost]),
  ).toMatchObject({ won: true, count: 2, text: 'Оскар 1, Золотой глобус 1' });
  expect(personLaurels(lost)).toMatchObject({
    won: false,
    count: 2,
    text: 'номинации: Оскар 2',
  });
  expect(personLaurels([])).toBeNull();
});

it('the categories: the title itself, director, roles, script; the same one once, with its count', () => {
  const names = (list: string[]) => categoryLines(list).map((c) => c.name);
  expect(
    names([
      'Костюмы',
      'Монтаж',
      'Женская роль второго плана',
      'Операторская работа',
      'Адаптированный сценарий',
      'Мужская роль (драма)',
      'Режиссёр',
      'Фильм (драма)',
    ]),
  ).toEqual([
    'Фильм (драма)',
    'Режиссёр',
    'Мужская роль (драма)',
    'Адаптированный сценарий',
    'Женская роль второго плана',
    'Операторская работа',
    'Монтаж',
    'Костюмы',
  ]);
  // Не названные в порядке — последними, как стоят в памяти.
  expect(names(['Свет', 'Трюки', 'Сериал (комедия)'])).toEqual([
    'Сериал (комедия)',
    'Свет',
    'Трюки',
  ]);
  expect(categoryLines(['Звук', 'Режиссёр', 'Звук'])).toEqual([
    { name: 'Режиссёр', count: 1 },
    { name: 'Звук', count: 2 },
  ]);
});
