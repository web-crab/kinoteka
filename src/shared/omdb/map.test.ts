import { describe, expect, it } from 'vitest';
import { awardOf, omdbInfo } from './map';

describe('main award', () => {
  it('reads the Oscar or the Primetime Emmy from the first phrase', () => {
    expect(awardOf('Won 4 Oscars. 42 wins & 52 nominations total')).toEqual({
      name: 'oscar',
      won: true,
      count: 4,
    });
    expect(awardOf('Won 1 Oscar. 45 wins & 148 nominations total')).toEqual({
      name: 'oscar',
      won: true,
      count: 1,
    });
    expect(
      awardOf('Nominated for 1 Oscar. 12 wins & 38 nominations total'),
    ).toEqual({ name: 'oscar', won: false, count: 1 });
    expect(
      awardOf('Won 59 Primetime Emmys. 396 wins & 656 nominations total'),
    ).toEqual({ name: 'emmy', won: true, count: 59 });
    expect(awardOf('Nominated for 3 Primetime Emmys. 5 wins total')).toEqual({
      name: 'emmy',
      won: false,
      count: 3,
    });
  });

  it('other awards and bare totals are not the main award', () => {
    expect(
      awardOf('Nominated for 2 BAFTA Awards. 24 wins & 27 nominations total'),
    ).toBeNull();
    expect(awardOf('Won 2 Golden Globes. 10 wins total')).toBeNull();
    expect(awardOf('8 wins & 34 nominations total')).toBeNull();
    expect(awardOf('N/A')).toBeNull();
    expect(awardOf(undefined)).toBeNull();
  });
});

describe('OMDb answer for a card', () => {
  it('takes the IMDb score and the main award', () => {
    expect(
      omdbInfo({
        Response: 'True',
        imdbRating: '8.7',
        Awards: 'Won 4 Oscars. 42 wins & 52 nominations total',
      }),
    ).toEqual({ imdb: 8.7, award: { name: 'oscar', won: true, count: 4 } });
  });

  it('without a score or for an unknown title gives nulls', () => {
    expect(
      omdbInfo({ Response: 'True', imdbRating: 'N/A', Awards: 'N/A' }),
    ).toEqual({ imdb: null, award: null });
    expect(
      omdbInfo({ Response: 'False', Error: 'Incorrect IMDb ID.' }),
    ).toEqual({ imdb: null, award: null });
  });
});
