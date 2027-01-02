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
      'Сезон 3, серия 5',
    ],
    [now('season', { season: 4 }), 'Новый сезон', '4 сезон'],
    [now('finale', { season: 3 }), 'Новый сезон', '3 сезон целиком'],
    [now('digital'), 'Вышел', 'В сети'],
    [now('cinema'), 'Вышел', 'В кино'],
    [now('trailer'), 'Трейлер', 'Трейлер'],
  ])('not seen yet: %o', (news, badge, line) => {
    expect(newsText(news, true, TODAY)).toEqual({
      badge,
      line,
      day: '20 декабря',
    });
  });

  it.each([
    [
      next('episode', '2026-12-28', { season: 3, episode: 6 }),
      'Сезон 3, серия 6',
      '28 декабря',
    ],
    [next('season', '2027-01-14', { season: 4 }), '4 сезон', '14 января'],
    [next('cinema', '2026-12-26'), 'В кино', 'Завтра'],
    [next('digital', '2027-07-08'), 'В сети', '8 июля 2027'],
  ])('a date ahead: %o', (news, line, day) => {
    expect(newsText(news, false, TODAY)).toEqual({ badge: '', line, day });
  });

  it.each([
    [{ kind: 'season', season: 4 } as const, '4 сезон'],
    [{ kind: 'season', season: 1 } as const, 'Анонс'],
    [{ kind: 'film' } as const, 'Анонс'],
  ])('announced without a date: no day, %o', (later, line) => {
    expect(newsText({ later }, false, TODAY)).toEqual({
      badge: '',
      line,
      day: '',
    });
  });

  it('what is not seen yet goes first, then the date, then the announcement', () => {
    const news: News = {
      ...now('season', { season: 3 }),
      ...next('season', '2027-01-14', { season: 4 }),
      later: { kind: 'season', season: 5 },
    };
    expect(newsText(news, true, TODAY).line).toBe('3 сезон');
    expect(newsText(news, false, TODAY).line).toBe('4 сезон');
    expect(
      newsText({ now: news.now, later: news.later }, false, TODAY).line,
    ).toBe('5 сезон');
  });

  it('seen and nothing ahead: what is out, no badge', () => {
    const news = now('episode', { season: 3, episode: 5, day: '2026-12-24' });
    expect(newsText(news, false, TODAY)).toEqual({
      badge: '',
      line: 'Сезон 3, серия 5',
      day: 'Вчера',
    });
  });

  it('nothing to say: empty', () => {
    expect(newsText({ status: 'Returning Series' }, false, TODAY)).toEqual({
      badge: '',
      line: '',
      day: '',
    });
  });
});

describe('outText', () => {
  it.each([
    [now('episode', { season: 3, episode: 5 }), '5 серия вышла 20 декабря'],
    [now('season', { season: 4, episode: 1 }), '4 сезон начался 20 декабря'],
    [now('finale', { season: 3 }), '3 сезон вышел целиком 20 декабря'],
    [now('digital'), 'Вышел в сети 20 декабря'],
    [now('cinema'), 'Вышел в кино 20 декабря'],
    [now('trailer'), ''],
    [{}, ''],
  ])('%o', (news, line) => {
    expect(outText(news)).toBe(line);
  });
});

describe('aheadText', () => {
  it.each([
    [
      next('season', '2027-01-14', { season: 4 }),
      '4 сезон — с 14 января · через 20 дней',
    ],
    [
      next('episode', '2026-12-28', { season: 3, episode: 5 }),
      '5 серия — 28 декабря · через 3 дня',
    ],
    [next('cinema', '2026-12-26'), 'В кино — 26 декабря · завтра'],
    [next('digital', '2026-12-25'), 'В сети — 25 декабря · сегодня'],
    [{ later: { kind: 'season' as const, season: 4 } }, 'Объявлен 4 сезон'],
    [{ later: { kind: 'film' as const } }, 'Дата выхода неизвестна'],
  ])('%o', (news, line) => {
    expect(aheadText(news, TODAY)).toBe(line);
  });

  it('nothing ahead: nothing to say, whatever is out', () => {
    expect(aheadText({}, TODAY)).toBe('');
    expect(aheadText(now('digital'), TODAY)).toBe('');
  });
});

describe('announced by AniList', () => {
  it.each([
    [
      { kind: 'season', season: 3, when: '2027-10' },
      '3 сезон',
      'Октябрь 2027',
      '3 сезон — октябрь 2027',
    ],
    [{ kind: 'movie', when: '2027' }, 'Фильм', '2027', 'Фильм — 2027'],
    [
      { kind: 'sequel', when: '2027-04-04' },
      'Продолжение',
      '4 апреля',
      'Продолжение — 4 апреля',
    ],
    [{ kind: 'sequel', when: '' }, 'Продолжение', '', 'Объявлено продолжение'],
    [{ kind: 'movie', when: '' }, 'Фильм', '', 'Объявлен фильм'],
    [
      { kind: 'season', season: 1, when: '2027-10' },
      'Премьера',
      'Октябрь 2027',
      'Премьера — октябрь 2027',
    ],
  ] as const)('%o', (later, line, day, ahead) => {
    expect(newsText({ later }, false, TODAY)).toEqual({ badge: '', line, day });
    expect(aheadText({ later }, TODAY)).toBe(ahead);
  });
});
