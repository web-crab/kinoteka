// Слова новостей: две строки под названием карточки, плашка слайда и строки «Следить».
// Единственное место, где они пишутся.
import { inDays, longDay, monthText, nearDay } from '../domain/schedule';
import { capital } from '../domain/titleMeta';
import type { Later, News, Next, Now, NowKind } from './news';

export interface CardNews {
  /** Плашка на слайде карусели; '' — новость увидели или ничего ещё не вышло. */
  badge: string;
  /** Что вышло или выйдет: «Сезон 4, серия 3», «В кино». */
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
};

/**
 * Вышло или только выйдет — слова одни: это видно по дню и цвету. Сезон с серией — словом
 * вперёд: «1 сезон, 60 серия» читалось как счёт с ошибкой, рядом бывает «1 сезон, 60 серий».
 */
function what({ kind, season, episode }: Now | Next): string {
  switch (kind) {
    case 'episode':
      return `Сезон ${season}, серия ${episode}`;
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
  }
}

/**
 * Вышедшее с днём: остаётся и после того, как новость увидели; о трейлере — ''. Года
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
      return '';
  }
}

const AHEAD: Record<Next['kind'], (next: Next) => string> = {
  episode: (next) => `${next.episode} серия`,
  season: (next) => `${next.season} сезон`,
  cinema: () => 'В кино',
  digital: () => 'В сети',
};

/** Объявленное; '' — это сам фильм или сериал: его ждут целиком. */
function laterWhat({ kind, season = 0 }: Later): string {
  if (kind === 'sequel') return 'Продолжение';
  if (kind === 'movie') return 'Фильм';
  return season > 1 ? `${season} сезон` : '';
}

/** Срок без дня («октябрь 2027», «2027») или с ним. */
const whenText = (
  when: string,
  today: string,
  day: (day: string, today: string) => string,
) => (when.length > 7 ? day(when, today) : monthText(when));

function laterLine(later: Later, today: string): string {
  const what = laterWhat(later);
  const { kind, when } = later;
  if (when) return `${what || 'Премьера'} — ${whenText(when, today, longDay)}`;
  if (!what) return 'Дата выхода неизвестна';
  return kind === 'sequel'
    ? 'Объявлено продолжение'
    : `Объявлен ${kind === 'movie' ? 'фильм' : what}`;
}

/**
 * Новость карточки. `fresh` — событие ещё не видели: оно первое, с плашкой; иначе ближайшее
 * впереди, объявленное без даты, а нет и его — последнее вышедшее.
 */
export function newsText(news: News, fresh: boolean, today: string): CardNews {
  const { now, next, later } = news;
  const badge = fresh && now ? BADGES[now.kind] : '';
  const event = (badge && now) || next;
  if (!event && later) {
    return {
      badge,
      line: laterWhat(later) || 'Анонс',
      day: capital(whenText(later.when ?? '', today, nearDay)),
    };
  }
  const shown = event ?? now;
  if (!shown) return { badge, line: '', day: '' };
  return { badge, line: what(shown), day: nearDay(shown.day, today) };
}

/**
 * Строка «что дальше» в шапке окна: что впереди, с какого дня и через сколько. Только месяц или
 * год — они и стоят, без срока — «объявлен»; впереди ничего — ''.
 */
export function aheadText({ next, later }: News, today: string): string {
  if (!next) return later ? laterLine(later, today) : '';
  const from = next.kind === 'season' ? 'с ' : '';
  const what = `${AHEAD[next.kind](next)} — ${from}${longDay(next.day, today)}`;
  return [what, inDays(next.day, today)].filter(Boolean).join(' · ');
}
