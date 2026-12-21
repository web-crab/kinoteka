import { expect, it } from 'vitest';
import { nominationsText, toAward } from './awards';

it('a won award with its count and the right ending', () => {
  const oscars = (count: number) => toAward('oscar', true, count).text;
  expect(oscars(1)).toBe('1 «Оскар»');
  expect(oscars(4)).toBe('4 «Оскара»');
  expect(oscars(11)).toBe('11 «Оскаров»');
  expect(oscars(21)).toBe('21 «Оскар»');
  expect(toAward('emmy', true, 59)).toEqual({
    name: 'emmy',
    won: true,
    count: 59,
    text: '59 «Эмми»',
  });
});

it('nominations without a win', () => {
  expect(toAward('oscar', false, 1).text).toBe('1 номинация на «Оскар»');
  expect(toAward('emmy', false, 3).text).toBe('3 номинации на «Эмми»');
  expect(toAward('oscar', false, 7).text).toBe('7 номинаций на «Оскар»');
  expect(nominationsText(5)).toBe('5 номинаций');
});
