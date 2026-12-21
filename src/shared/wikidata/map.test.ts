import { describe, expect, it } from 'vitest';
import fishburne from '../../backend/fixtures/wikidata/nm0000401.json';
import matrix from '../../backend/fixtures/wikidata/tt0133093.json';
import type { WikidataAnswer } from './client';
import { awardsOf, categoryName, filmAwards } from './map';

describe('categoryName', () => {
  const cases: [string, string, string][] = [
    [
      'премия «Оскар» за лучший звуковой монтаж',
      'Academy Award for Best Sound Editing',
      'Звуковой монтаж',
    ],
    [
      'Премия «Оскар» за лучшие визуальные эффекты',
      'Academy Award for Best Visual Effects',
      'Визуальные эффекты',
    ],
    [
      'Премия «Эмми» за лучшую мужскую роль в короткометражном комедийном или драматическом сериале',
      'Primetime Emmy Award for Outstanding Actor in a Short Form Comedy or Drama Series',
      'Мужская роль в короткометражном комедийном или драматическом сериале',
    ],
    [
      'Премия «Эмми» в категории «Лучший приглашённый актёр в драматическом телесериале»',
      'Primetime Emmy Award for Outstanding Guest Actor in a Drama Series',
      'Приглашённый актёр в драматическом телесериале',
    ],
    [
      'Прайм-таймовая премия «Эмми» за лучший телефильм',
      'Primetime Emmy Award for Outstanding Television Movie',
      'Телефильм',
    ],
    [
      'премия «Оскар» за лучшую режиссуру',
      'Academy Award for Best Director',
      'Режиссура',
    ],
    [
      'премия «Оскар» за лучшую песню',
      'Academy Award for Best Original Song',
      'Песня',
    ],
    [
      'премия «Оскар» за лучшего актёра',
      'Academy Award for Best Actor',
      'За лучшего актёра',
    ],
    [
      'Academy Award for Best Film Editing',
      'Academy Award for Best Film Editing',
      'Film Editing',
    ],
    // Every one is the best of something: without the word, in any case.
    [
      'премия «Оскар» за лучшую мужскую роль второго плана',
      'Academy Award for Best Supporting Actor',
      'Мужская роль второго плана',
    ],
    [
      'премия «Оскар» в категории «лучший  звук»',
      'Academy Award for Best Sound',
      'Звук',
    ],
    [
      '',
      'Primetime Emmy Award for Outstanding Guest Actor in a Drama Series',
      'Guest Actor in a Drama Series',
    ],
    // Only a whole word goes, and not the whole name.
    [
      'премия «Оскар» в категории «Лучшийфильм»',
      'Academy Award for Best Picture',
      'Лучшийфильм',
    ],
    [
      'премия «Оскар» в категории «Лучший»',
      'Academy Award for Best Picture',
      'Лучший',
    ],
  ];
  it.each(cases)('%s → %s', (label, en, name) => {
    expect(categoryName(label, en)).toBe(name);
  });
});

describe('awardsOf', () => {
  it('keeps the Oscars and drops a nomination that won', () => {
    const entries = awardsOf(matrix as WikidataAnswer);
    expect(entries).toHaveLength(4);
    for (const e of entries) {
      expect(e).toMatchObject({
        name: 'oscar',
        won: true,
        year: '2000',
        work: null,
      });
    }
  });

  it('orders wins, then nominations; the Oscar before the Emmy; newer first', () => {
    const entries = awardsOf(fishburne as WikidataAnswer);
    expect(
      entries.map((e) => [e.name, e.won, e.year, e.work?.title ?? '']),
    ).toEqual([
      ['emmy', true, '2020', 'FreeRayshawn'],
      ['emmy', true, '1997', 'Дети Мисс Эверс'],
      ['emmy', true, '1993', 'TriBeCa'],
      ['oscar', false, '1994', 'На что способна любовь'],
      ['emmy', false, '1996', 'Пилоты из Таскиги'],
    ]);
    expect(entries[0]!.work).toEqual({
      title: 'FreeRayshawn',
      media: 'tv',
      tmdb: 98624,
    });
    expect(entries[1]!.work).toMatchObject({ media: 'movie', tmdb: 133958 });
    expect(entries[4]!.work).toEqual({
      title: 'Пилоты из Таскиги',
      media: null,
      tmdb: null,
    });
    expect(entries[3]!.category).toBe('Мужская роль');
  });
});

it('filmAwards names the categories without «Лучший» and sorts them by that name', () => {
  expect(filmAwards(awardsOf(matrix as WikidataAnswer), 'oscar')).toEqual({
    wins: ['Визуальные эффекты', 'Звук', 'Звуковой монтаж', 'Монтаж'],
    noms: [],
  });
});
