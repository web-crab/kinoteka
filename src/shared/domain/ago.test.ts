import { describe, expect, it } from 'vitest';
import { agoText } from './ago';

const NOW = new Date(2026, 11, 26, 12);
/** Полдень дня по календарю устройства. */
const ago = (y: number, m: number, d: number) =>
  agoText(new Date(y, m - 1, d, 12).toISOString(), NOW);

describe('how long ago in words', () => {
  it('weeks until a month has passed', () => {
    expect(ago(2026, 12, 19)).toBe('неделю назад');
    expect(ago(2026, 12, 13)).toBe('неделю назад');
    expect(ago(2026, 12, 12)).toBe('2 недели назад');
    expect(ago(2026, 12, 5)).toBe('3 недели назад');
    expect(ago(2026, 11, 27)).toBe('4 недели назад');
  });

  it('months by the calendar until a year has passed', () => {
    expect(ago(2026, 11, 26)).toBe('месяц назад');
    expect(ago(2026, 10, 27)).toBe('месяц назад');
    expect(ago(2026, 10, 26)).toBe('2 месяца назад');
    expect(ago(2026, 7, 1)).toBe('5 месяцев назад');
    expect(ago(2025, 12, 27)).toBe('11 месяцев назад');
  });

  it('years, whole ones', () => {
    expect(ago(2025, 12, 26)).toBe('год назад');
    expect(ago(2024, 12, 27)).toBe('год назад');
    expect(ago(2024, 12, 26)).toBe('2 года назад');
    expect(ago(2021, 1, 1)).toBe('5 лет назад');
    expect(ago(2005, 12, 26)).toBe('21 год назад');
  });

  it('two weeks to the minute: the first moment the shelf takes a title', () => {
    const from = new Date(NOW.getTime() - 14 * 24 * 60 * 60 * 1000);
    expect(agoText(from.toISOString(), NOW)).toBe('2 недели назад');
  });

  it('under a week, ahead or no date: nothing', () => {
    expect(ago(2026, 12, 20)).toBe('');
    expect(ago(2027, 1, 20)).toBe('');
    expect(agoText('', NOW)).toBe('');
  });
});
