// Слова новостей: плашка на постере и строка под названием. Единственное место, где они пишутся.
import { dayText, inDays } from '../domain/schedule';
import type { Later, News, Next, Now, NowKind } from './news';

export interface CardNews {
  /** Плашка на постере; '' — без неё. */
  badge: string;
  /** Коралловая (ещё не видели), тёмная с датой или тёмная без неё. */
  tone: 'new' | 'date' | 'none';
  line: string;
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

function nowLine({ kind, season, episode }: Now): string {
  switch (kind) {
    case 'episode':
      return `${episode} серия · ${season} сезон`;
    case 'season':
      return `Начался ${season} сезон`;
    case 'finale':
      return `${season} сезон вышел целиком`;
    case 'digital':
      return 'Вышел в цифре';
    case 'cinema':
      return 'Вышел в кино';
    case 'trailer':
      return 'Новый трейлер';
    case 'ended':
      return 'Сериал закрыт';
  }
}

const AHEAD: Record<Next['kind'], (next: Next) => string> = {
  episode: (next) => `${next.episode} серия`,
  season: (next) => `${next.season} сезон`,
  cinema: () => 'В кино',
  digital: () => 'В цифре',
};

function nextLine(next: Next, today: string): string {
  // Файл бывает вчерашним: у прошедшего дня срока нет, остаётся дата.
  const when = inDays(next.day, today) || dayText(next.day, today);
  const line = `${AHEAD[next.kind](next)} · ${when}`;
  return next.moved ? `${line} · перенесён` : line;
}

/** Первый сезон не «объявлен»: ждут сам сериал. */
const laterLine = ({ kind, season = 0 }: Later): string =>
  kind === 'season' && season > 1 ? `Объявлен ${season} сезон` : 'Даты нет';

/** `fresh` — событие ещё не видели: коралловая плашка `now`; иначе плашка даты или «Без даты». */
export function newsText(news: News, fresh: boolean, today: string): CardNews {
  const { now, next, later } = news;
  if (fresh && now) {
    return { badge: BADGES[now.kind], tone: 'new', line: nowLine(now) };
  }
  if (next) {
    const badge = dayText(next.day, today);
    return { badge, tone: 'date', line: nextLine(next, today) };
  }
  if (later) {
    return { badge: 'Без даты', tone: 'none', line: laterLine(later) };
  }
  return { badge: '', tone: 'none', line: now ? nowLine(now) : '' };
}

/**
 * Строка «что дальше» в шапке окна: что впереди, с какого дня и через сколько. Без даты —
 * «объявлен»; впереди ничего — ''.
 */
export function aheadText({ next, later }: News, today: string): string {
  if (!next) return later ? laterLine(later) : '';
  const from = next.kind === 'season' ? 'с ' : '';
  const what = `${AHEAD[next.kind](next)} — ${from}${dayText(next.day, today)}`;
  const moved = next.moved ? 'перенесён' : '';
  return [what, inDays(next.day, today), moved].filter(Boolean).join(' · ');
}
