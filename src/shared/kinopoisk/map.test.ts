// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { mapReviews } from './map';

const raw = {
  kinopoiskId: 7,
  type: 'POSITIVE',
  date: '2010-09-05T20:37:00',
  positiveRating: 122,
  negativeRating: 12,
  author: 'Зритель',
  title: 'Заголовок',
  description: 'Первый абзац.\r\n\r\nВторой.',
};

it('a review as the panel shows it, and where the next page is', () => {
  expect(
    mapReviews(301, 1, {
      total: 45,
      totalPages: 3,
      totalPositiveReviews: 30,
      totalNegativeReviews: 10,
      totalNeutralReviews: 5,
      items: [raw],
    }),
  ).toEqual({
    total: 45,
    good: 30,
    bad: 10,
    even: 5,
    list: [
      {
        id: 7,
        tone: 'good',
        date: '5 сентября 2010',
        author: 'Зритель',
        title: 'Заголовок',
        text: 'Первый абзац.\n\nВторой.',
        useful: 122,
        votes: 134,
      },
    ],
    next: { id: 301, page: 2 },
  });
  expect(mapReviews(301, 3, { totalPages: 3, items: [] }).next).toBeNull();
});

it('markup in the text becomes plain text, paragraphs stay', () => {
  const text = (description: string) =>
    mapReviews(1, 1, { items: [{ ...raw, description }] }).list[0]!.text;
  expect(text('<b>Сильно</b> &laquo;да&raquo;<br><br />И ещё')).toBe(
    'Сильно «да»\n\nИ ещё',
  );
  expect(text('Раз\r\n\r\n\r\n\r\n  Два  ')).toBe('Раз\n\nДва');
});

it('a review without a text is left out; an unknown tone and an empty title are fine', () => {
  const { list } = mapReviews(1, 1, {
    items: [
      { ...raw, description: null },
      { ...raw, kinopoiskId: 8, type: 'UNKNOWN', title: null },
    ],
  });
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ id: 8, tone: null, title: '' });
});

it('first the reviews readers agree with, not the ones with most votes', () => {
  const voted = (
    id: number,
    positiveRating: number,
    negativeRating: number,
  ) => ({
    ...raw,
    kinopoiskId: id,
    positiveRating,
    negativeRating,
  });
  const { list } = mapReviews(1, 1, {
    items: [voted(1, 2346, 4655), voted(2, 1335, 289), voted(3, 367, 120)],
  });
  expect(list.map((r) => r.id)).toEqual([2, 3, 1]);
});
