import { describe, expect, it } from 'vitest';
import {
  cardLine,
  countryName,
  genreNames,
  genresText,
  runtimeText,
  seasonsText,
  yearsOf,
} from './titleMeta';

describe('years on a card', () => {
  it('a film, or a series TMDB has not described yet: its year', () => {
    expect(yearsOf('1999', undefined)).toBe('1999');
  });

  it('an ended series: first and last year', () => {
    expect(yearsOf('2011', '2019')).toBe('2011–2019');
  });

  it('a series that ended the year it began: the year twice, so it reads as a series', () => {
    expect(yearsOf('2012', '2012')).toBe('2012–2012');
  });

  it('a running series: «с» and the first year', () => {
    expect(yearsOf('2022', null)).toBe('2022–…');
  });

  it('no first year: nothing', () => {
    expect(yearsOf('', '2019')).toBe('');
    expect(yearsOf('', null)).toBe('');
  });

  it('the line under the title: the years, then the genres', () => {
    expect(cardLine('1999', undefined, ['боевик', 'фантастика'])).toBe(
      '1999, боевик, фантастика',
    );
    expect(cardLine('2021', '2024', ['боевик', 'приключения'])).toBe(
      '2021–2024, боевик, приключения',
    );
    expect(cardLine('1999', undefined, [])).toBe('1999');
    // No year: the genres, the first capitalized.
    expect(cardLine('', undefined, ['драма'])).toBe('Драма');
    expect(cardLine('', undefined, [])).toBe('');
  });
});

describe('country on a card', () => {
  it('a short Russian name from the ISO code', () => {
    expect(countryName('US')).toBe('США');
    expect(countryName('GB')).toBe('Британия');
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

describe('the panel of a card', () => {
  it('a runtime: «2 ч 16 мин», under an hour the minutes alone, unknown nothing', () => {
    expect(runtimeText(120)).toBe('2 ч 0 мин');
    expect(runtimeText(136)).toBe('2 ч 16 мин');
    expect(runtimeText(45)).toBe('45 мин');
    expect(runtimeText(0)).toBe('');
    expect(runtimeText(null)).toBe('');
  });

  it('seasons and episodes; episodes may be unknown', () => {
    expect(seasonsText(8, 73)).toBe('8 сезонов, 73 серии');
    expect(seasonsText(1, 8)).toBe('1 сезон, 8 серий');
    expect(seasonsText(2, 21)).toBe('2 сезона, 21 серия');
    expect(seasonsText(3, 0)).toBe('3 сезона');
    expect(seasonsText(0, 10)).toBe('');
  });

  it("IMDb's genres in Russian: two at most, a cartoon's «мультфильм» left out (the poster says it)", () => {
    expect(genreNames(['Action', 'Sci-Fi'])).toEqual(['боевик', 'фантастика']);
    expect(genreNames(['Adventure', 'Animation', 'Family'])).toEqual([
      'приключения',
      'семейный',
    ]);
    expect(genreNames(['Crime', 'Drama', 'Thriller'])).toEqual([
      'криминал',
      'драма',
    ]);
    // A genre the site has no name for yet is left out.
    expect(genreNames(['Cyberpunk', 'Drama'])).toEqual(['драма']);
    expect(genreNames([])).toEqual([]);
  });

  it('genres: the first one capitalized, comma between', () => {
    expect(genresText(['фантастика', 'боевик'])).toBe('Фантастика, боевик');
    expect(genresText(['НФ и фэнтези'])).toBe('НФ и фэнтези');
    expect(genresText([])).toBe('');
  });
});
