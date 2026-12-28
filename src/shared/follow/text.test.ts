import { describe, expect, it } from 'vitest';
import type { News, Next, Now } from './news';
import { aheadText, newsText, outText } from './text';

const TODAY = '2026-12-25';

const now = (kind: Now['kind'], over: Partial<Now> = {}): News => ({
  now: { kind, day: '2026-12-20', ...over },
});
const next = (kind: Next['kind'], day: string, over: Partial<Next> = {}) => ({
  next: { kind, day, ...over },
});

describe('newsText', () => {
  it.each([
    [
      now('episode', { season: 3, episode: 5 }),
      'Новая серия',
      '5 серия · 3 сезон',
    ],
    [now('season', { season: 4 }), 'Новый сезон', 'Начался 4 сезон'],
    [now('finale', { season: 3 }), 'Новый сезон', '3 сезон вышел целиком'],
    [now('digital'), 'Вышел', 'Вышел в цифре'],
    [now('cinema'), 'Вышел', 'Вышел в кино'],
    [now('trailer'), 'Трейлер', 'Новый трейлер'],
    [now('ended'), 'Закрыт', 'Сериал закрыт'],
  ])('not seen yet: %o', (news, badge, line) => {
    expect(newsText(news, true, TODAY)).toEqual({ badge, tone: 'new', line });
  });

  it.each([
    [
      next('episode', '2026-12-28', { season: 3, episode: 6 }),
      '28 дек.',
      '6 серия · через 3 дня',
    ],
    [
      next('season', '2027-01-14', { season: 4 }),
      '14 янв. 2027',
      '4 сезон · через 20 дней',
    ],
    [next('cinema', '2026-12-26'), '26 дек.', 'В кино · завтра'],
    [next('digital', '2027-02-03'), '3 фев. 2027', 'В цифре · через 40 дней'],
    [
      next('cinema', '2026-12-25', { moved: true }),
      '25 дек.',
      'В кино · сегодня · перенесён',
    ],
  ])('a date ahead: %o', (news, badge, line) => {
    expect(newsText(news, false, TODAY)).toEqual({
      badge,
      tone: 'date',
      line,
    });
  });

  it('a date that has passed since the file was built: the date in place of «in N days»', () => {
    const news = next('episode', '2026-12-23', { season: 1, episode: 2 });
    expect(newsText(news, false, TODAY).line).toBe('2 серия · 23 дек.');
  });

  it.each([
    [{ kind: 'season', season: 4 } as const, 'Объявлен 4 сезон'],
    [{ kind: 'season', season: 1 } as const, 'Даты нет'],
    [{ kind: 'film' } as const, 'Даты нет'],
  ])('announced without a date, no badge: %o', (later, line) => {
    expect(newsText({ later }, false, TODAY)).toEqual({
      badge: '',
      tone: 'none',
      line,
    });
  });

  it('what is not seen yet goes first, then the date, then the announcement', () => {
    const news: News = {
      ...now('season', { season: 3 }),
      ...next('season', '2027-01-14', { season: 4 }),
      later: { kind: 'season', season: 5 },
    };
    expect(newsText(news, true, TODAY).badge).toBe('Новый сезон');
    expect(newsText(news, false, TODAY).badge).toBe('14 янв. 2027');
    expect(
      newsText({ now: news.now, later: news.later }, false, TODAY).line,
    ).toBe('Объявлен 5 сезон');
  });

  it('seen, the next episode of the season ahead: what is out stays in words', () => {
    const news: News = {
      ...now('episode', { season: 3, episode: 5 }),
      ...next('episode', '2026-12-28', { season: 3, episode: 6 }),
    };
    expect(newsText(news, false, TODAY)).toEqual({
      badge: '28 дек.',
      tone: 'date',
      line: '5 серия вышла 20 дек.',
    });
  });

  it('seen, something else ahead: the words of what the date is about', () => {
    expect(
      newsText(
        {
          ...now('finale', { season: 3 }),
          ...next('season', '2027-01-14', { season: 4 }),
        },
        false,
        TODAY,
      ).line,
    ).toBe('4 сезон · через 20 дней');
    expect(
      newsText(
        { ...now('cinema'), ...next('digital', '2027-02-03') },
        false,
        TODAY,
      ).line,
    ).toBe('В цифре · через 40 дней');
  });

  it('seen and nothing ahead: the words of the event, no badge', () => {
    expect(newsText(now('trailer'), false, TODAY)).toEqual({
      badge: '',
      tone: 'none',
      line: 'Новый трейлер',
    });
  });

  it('nothing to say: empty', () => {
    expect(newsText({ status: 'Returning Series' }, false, TODAY)).toEqual({
      badge: '',
      tone: 'none',
      line: '',
    });
  });
});

describe('outText', () => {
  it.each([
    [now('episode', { season: 3, episode: 5 }), '5 серия вышла 20 дек.'],
    [now('season', { season: 4, episode: 1 }), '4 сезон начался 20 дек.'],
    [now('finale', { season: 3 }), '3 сезон вышел целиком 20 дек.'],
    [now('digital'), 'Вышел в цифре 20 дек.'],
    [now('cinema'), 'Вышел в кино 20 дек.'],
    [now('trailer'), ''],
    [now('ended'), ''],
    [{}, ''],
  ])('%o', (news, line) => {
    expect(outText(news)).toBe(line);
  });
});

describe('aheadText', () => {
  it.each([
    [
      next('season', '2027-01-14', { season: 4 }),
      '4 сезон — с 14 янв. 2027 · через 20 дней',
    ],
    [
      next('episode', '2026-12-28', { season: 3, episode: 5 }),
      '5 серия — 28 дек. · через 3 дня',
    ],
    [next('cinema', '2026-12-26'), 'В кино — 26 дек. · завтра'],
    [next('digital', '2026-12-25'), 'В цифре — 25 дек. · сегодня'],
    [
      next('cinema', '2026-12-26', { moved: true }),
      'В кино — 26 дек. · завтра · перенесён',
    ],
    [{ later: { kind: 'season' as const, season: 4 } }, 'Объявлен 4 сезон'],
    [{ later: { kind: 'film' as const } }, 'Даты нет'],
  ])('%o', (news, line) => {
    expect(aheadText(news, TODAY)).toBe(line);
  });

  it('nothing ahead: nothing to say, whatever is out', () => {
    expect(aheadText({}, TODAY)).toBe('');
    expect(aheadText(now('digital'), TODAY)).toBe('');
  });
});
