import { expect, it } from 'vitest';
import { nameLines } from './people';

it('nameLines puts the last word on the second line', () => {
  expect(nameLines('Лана Вачовски')).toEqual(['Лана', 'Вачовски']);
  expect(nameLines('Д. Б. Уайсс')).toEqual(['Д. Б.', 'Уайсс']);
  expect(nameLines('  Мэтт   Доран ')).toEqual(['Мэтт', 'Доран']);
  expect(nameLines('Шер')).toEqual(['Шер', '']);
});
