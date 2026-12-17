import { describe, expect, it } from 'vitest';
import { countryName, yearsOf } from './titleMeta';

describe('years on a card', () => {
  it('a film, or a series TMDB has not described yet: its year', () => {
    expect(yearsOf('1999', undefined)).toBe('1999');
  });

  it('an ended series: first and last year, once when they are the same', () => {
    expect(yearsOf('2011', '2019')).toBe('2011–2019');
    expect(yearsOf('2023', '2023')).toBe('2023');
  });

  it('a running series: «с» and the first year', () => {
    expect(yearsOf('2022', null)).toBe('с 2022');
  });

  it('no first year: nothing', () => {
    expect(yearsOf('', '2019')).toBe('');
    expect(yearsOf('', null)).toBe('');
  });
});

describe('country on a card', () => {
  it('a short Russian name from the ISO code', () => {
    expect(countryName('US')).toBe('США');
    expect(countryName('GB')).toBe('Великобритания');
    expect(countryName('JP')).toBe('Япония');
    expect(countryName('KR')).toBe('Южная Корея');
    expect(countryName('HK')).toBe('Гонконг');
  });

  it('countries that are gone keep their names', () => {
    expect(countryName('SU')).toBe('СССР');
    expect(countryName('YU')).toBe('Югославия');
    expect(countryName('XC')).toBe('Чехословакия');
    expect(countryName('XG')).toBe('ГДР');
  });

  it('no code: nothing', () => {
    expect(countryName('')).toBe('');
  });
});
