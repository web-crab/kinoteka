import type { QueryClient } from '@tanstack/react-query';
import type { Backend } from '../backend';
import { createStore } from '../shared/store/store';
import { TmdbError } from '../shared/tmdb/client';
import { personOptions, titleOptions } from '../shared/tmdb/windowQueries';
import type { AppRouter } from './router';

// Только dev-сервер: загрузку страниц фильма и человека можно рассмотреть. Снимок отвечает
// за миллисекунды, а посещённая страница и вовсе берётся из кэша. Кнопки — `SlowPanel`.

/** Как отвечает TMDB странице, которую открыли; `stuck` — никак. */
export type Pace = 'now' | 'second' | 'three' | 'stuck' | 'error';

/** Держится до перезагрузки: забытое «Стоит» не должно встретить сломанным сайтом. */
export const pace = createStore<Pace>('now');

const WAITS: Record<Exclude<Pace, 'stuck'>, number> = {
  now: 0,
  second: 1000,
  three: 3000,
  error: 0,
};

/** «movie/603», «person/6384», под кадрами и фото тоже; '' — на странице не фильм и не человек. */
export const pageOf = (pathname: string): string =>
  /^\/((?:movie|tv|person)\/\d+)(?:\/|$)/.exec(pathname)?.[1] ?? '';

/** Открытая страница. Ждёт только она: карусель и заставка спрашивают те же ответы. */
let open = '';

async function wait(page: string): Promise<void> {
  const now = pace.get();
  if (page !== open || now === 'now') return;
  if (now === 'stuck') return new Promise(() => {});
  await new Promise((resolve) => setTimeout(resolve, WAITS[now]));
  // Как без сети: запрос пробуется ещё раз, поэтому ошибка видна через секунду.
  if (now === 'error') throw new TmdbError(0, 'Нет связи с TMDB');
}

/** Бэкенд, чей TMDB отвечает открытой странице так, как выбрано. */
export function slowed(backend: Backend): Backend {
  return {
    ...backend,
    tmdb: (cfg) => {
      const tmdb = backend.tmdb(cfg);
      return (
        tmdb && {
          ...tmdb,
          details: async (media, id) => {
            await wait(`${media}/${id}`);
            return tmdb.details(media, id);
          },
          person: async (id) => {
            await wait(`person/${id}`);
            return tmdb.person(id);
          },
        }
      );
    },
  };
}

function keyOf(page: string) {
  const [kind, id] = page.split('/');
  return kind === 'movie' || kind === 'tv'
    ? titleOptions(null, kind, Number(id)).queryKey
    : personOptions(null, Number(id)).queryKey;
}

/** Открытая страница загружается заново, на месте. */
export function replay(client: QueryClient, page: string): void {
  open = page;
  void client.resetQueries({ queryKey: keyOf(page) });
}

/**
 * Страница, открытая при выбранной загрузке, показывает её всегда: то, что запомнили прошлый
 * раз и наведение, выбрасывается. «Назад» — как у всех, сразу.
 */
export function watchPages(router: AppRouter, client: QueryClient): void {
  router.subscribe('onBeforeNavigate', ({ fromLocation, toLocation }) => {
    const page = pageOf(toLocation.pathname);
    const same = page === pageOf(fromLocation?.pathname ?? '');
    const back =
      toLocation.state.__TSR_index < (fromLocation?.state.__TSR_index ?? 0);
    open = page;
    if (!page || same || back || pace.get() === 'now') return;
    client.removeQueries({ queryKey: keyOf(page) });
  });
}
