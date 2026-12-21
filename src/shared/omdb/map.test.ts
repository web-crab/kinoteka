import { describe, expect, it } from 'vitest';
import { toAward } from '../domain/awards';
import { omdbAward } from './map';

const award = (Awards?: string) => omdbAward({ Response: 'True', Awards });

describe("a card's award from OMDb", () => {
  it('reads the Oscar or the Primetime Emmy from the first phrase', () => {
    expect(award('Won 4 Oscars. 42 wins & 52 nominations total')).toEqual(
      toAward('oscar', true, 4),
    );
    expect(award('Won 1 Oscar. 45 wins & 148 nominations total')).toEqual(
      toAward('oscar', true, 1),
    );
    expect(
      award('Nominated for 1 Oscar. 12 wins & 38 nominations total'),
    ).toEqual(toAward('oscar', false, 1));
    expect(
      award('Won 59 Primetime Emmys. 396 wins & 656 nominations total'),
    ).toEqual(toAward('emmy', true, 59));
    expect(award('Nominated for 3 Primetime Emmys. 5 wins total')).toEqual(
      toAward('emmy', false, 3),
    );
  });

  it('other awards, bare totals and an unknown title give none', () => {
    expect(
      award('Nominated for 2 BAFTA Awards. 24 wins & 27 nominations total'),
    ).toBeNull();
    expect(award('Won 2 Golden Globes. 10 wins total')).toBeNull();
    expect(award('8 wins & 34 nominations total')).toBeNull();
    expect(award('N/A')).toBeNull();
    expect(award(undefined)).toBeNull();
    expect(
      omdbAward({
        Response: 'False',
        Error: 'Incorrect IMDb ID.',
        Awards: 'Won 4 Oscars.',
      }),
    ).toBeNull();
  });
});
