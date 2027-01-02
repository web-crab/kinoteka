import type { Services } from '../app/services';
import { GithubError } from './github/client';
import type { Cfg } from './domain/types';
import { sleep } from './lib/sleep';
import { TmdbError } from './tmdb/client';

/**
 * Вошли ли: ключи приходят вместе, из файла под паролем, и сохранить в настройках можно только оба.
 * До входа сайт ничего не спрашивает, и следят за этим на границе: страницы — `AuthGate`, их
 * запросы — `App`, загрузчики маршрутов — `askAhead`, файлы рядом с каталогом — `loadFiles`, каталог
 * — `createServices`. За ней ключи есть всегда.
 */
export const hasKeys = (cfg: Cfg) => cfg.tmdb !== '' && cfg.gh !== '';

/** Дольше ответа не ждём. */
const SLOW = 8000;

/** Служба не пускает с этим ключом. 404 — так GitHub отвечает ключу, которому репозиторий не виден. */
export const isRefusal = (e: unknown) =>
  (e instanceof GithubError || e instanceof TmdbError) &&
  [401, 403, 404].includes(e.status);

/** Отказали ли. Не узнать (нет сети, сбой) — верим человеку. */
const refusal = (ask: Promise<unknown> | undefined) =>
  Promise.race([
    Promise.resolve(ask).then(() => false, isRefusal),
    sleep(SLOW).then(() => false),
  ]);

/**
 * Лишний знак от копирования: «…», кириллица, невидимый пробел. Такой ключ браузер в запрос не
 * поставит, и ответ был бы как без сети: поверили бы и ему.
 */
const garbled = (key: string) => /[^\x21-\x7e]/.test(key);

/**
 * Что из нового (`next`) не пускает: спрашивает им то же, что спросит сайт. Чего не меняли
 * (`now`), не спрашивает: истёкший ключ не мешает сохранить другой.
 */
export async function refusedKeys(
  backend: Services['backend'],
  next: Cfg,
  now: Cfg,
) {
  const [tmdb, github] = await Promise.all([
    refusal(
      next.tmdb === now.tmdb ? undefined : backend.tmdb(next).trending('movie'),
    ),
    refusal(next.gh === now.gh ? undefined : backend.github(next).pull()),
  ]);
  return {
    tmdb: tmdb || garbled(next.tmdb),
    gh: github || garbled(next.gh),
  };
}
