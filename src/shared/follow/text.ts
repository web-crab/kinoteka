// Слова новостей: две строки под названием карточки, плашка слайда и строки «Следить».
// Единственное место, где они пишутся.
import { inDays, longDay, nearDay } from '../domain/schedule';
import type { Later, News, Next, Now, NowKind } from './news';

export interface CardNews {
  /** Плашка на слайде карусели; '' — новость увидели или ничего ещё не вышло. */
  badge: string;
  /** Что вышло или выйдет: «4 сезон, 3 серия», «В кино». */
  line: string;
  /** Когда: «Вчера», «29 марта»; '' — дня нет. */
  day: string;
}

const BADGES: Record<NowKind, string> = {
  episode: 'Новая серия',
  season: 'Новый сезон',
  finale: 'Новый сезон',
  digital: 'Вышел',
  cinema: 'Вышел',
  trailer: 'Трейлер',
  ended: 'Закрыт',
};

/** Вышло или только выйдет — слова одни: это видно по дню и цвету. */
function what({ kind, season, episode }: Now | Next): string {
  switch (kind) {
    case 'episode':
      return `${season} сезон, ${episode} серия`;
    case 'season':
      return `${season} сезон`;
    case 'finale':
      return `${season} сезон целиком`;
    case 'digital':
      return 'В сети';
    case 'cinema':
      return 'В кино';
    case 'trailer':
      return 'Трейлер';
    case 'ended':
      return 'Сериал закрыт';
  }
}

/**
 * Вышедшее с днём: остаётся и после того, как новость увидели; о трейлере и закрытии — ''. Года
 * нет и в январе: вышедшему не больше шестидесяти дней.
 */
export function outText({ now }: News): string {
  if (!now) return '';
  const { kind, day, season, episode } = now;
  const on = longDay(day, day);
  switch (kind) {
    case 'episode':
      return `${episode} серия вышла ${on}`;
    case 'season':
      return `${season} сезон начался ${on}`;
    case 'finale':
      return `${season} сезон вышел целиком ${on}`;
    case 'digital':
      return `Вышел в сети ${on}`;
    case 'cinema':
      return `Вышел в кино ${on}`;
    case 'trailer':
    case 'ended':
      return '';
  }
}

const AHEAD: Record<Next['kind'], (next: Next) => string> = {
  episode: (next) => `${next.episode} серия`,
  season: (next) => `${next.season} сезон`,
  cinema: () => 'В кино',
  digital: () => 'В сети',
};

/** Первый сезон не «объявлен»: ждут сам сериал. */
const laterLine = ({ kind, season = 0 }: Later): string =>
  kind === 'season' && season > 1 ? `Объявлен ${season} сезон` : 'Даты нет';

/**
 * Новость карточки. `fresh` — событие ещё не видели: оно первое, с плашкой; иначе ближайшее
 * впереди, объявленное без даты, а нет и его — последнее вышедшее.
 */
export function newsText(news: News, fresh: boolean, today: string): CardNews {
  const { now, next, later } = news;
  const badge = fresh && now ? BADGES[now.kind] : '';
  const event = (badge && now) || next;
  if (!event && later) {
    // Первый сезон не «1 сезон»: ждут сам сериал.
    const { season = 0 } = later;
    return { badge, line: season > 1 ? `${season} сезон` : 'Анонс', day: '' };
  }
  const shown = event ?? now;
  if (!shown) return { badge, line: '', day: '' };
  const day = shown.kind === 'ended' ? '' : nearDay(shown.day, today);
  return { badge, line: what(shown), day };
}

/**
 * Строка «что дальше» в шапке окна: что впереди, с какого дня и через сколько. Без даты —
 * «объявлен»; впереди ничего — ''.
 */
export function aheadText({ next, later }: News, today: string): string {
  if (!next) return later ? laterLine(later) : '';
  const from = next.kind === 'season' ? 'с ' : '';
  const what = `${AHEAD[next.kind](next)} — ${from}${longDay(next.day, today)}`;
  const moved = next.moved ? 'перенесён' : '';
  return [what, inDays(next.day, today), moved].filter(Boolean).join(' · ');
}
