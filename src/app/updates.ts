import { createStore, useStore } from '../shared/store/store';

/** Что `watchUpdates` нужно от `navigator.serviceWorker`. */
interface Workers extends EventTarget {
  controller: unknown;
  getRegistration(): Promise<{ update(): Promise<unknown> } | undefined>;
}

interface Page extends EventTarget {
  visibilityState: string;
  querySelector(selector: string): unknown;
}

/**
 * Что перезагрузка испортила бы: открытое поверх страницы (трейлер начался бы сначала, рецензии
 * спросили бы заново) и вписанное в поля, в фокусе они или нет: за вторым ключом уходят в другую
 * вкладку. Слова поиска лежат в адресе, а с заставкой (`Screensaver`) терять нечего.
 */
const BUSY =
  'dialog[open]:not([aria-label="Заставка"]), input:not(:placeholder-shown, [hidden], [type=search])';

/**
 * Следит за новой версией сайта. Её service worker сам скачивает файлы и сразу берёт открытые
 * страницы себе (vite.config.ts: skipWaiting, clientsClaim), но страница до перезагрузки работает
 * на скрипте, с которым началась. Скрытая перезагружается сама, видимая — когда её скроют; до
 * этого о версии говорит `onReady` (решение пользователя 02.01.2027). Первый worker первого
 * захода тоже берёт страницу себе: это не новая версия. Сам браузер спрашивает о ней только при
 * загрузке, а страница бывает открыта днями, поэтому спрашиваем, когда её скрыли и когда к ней
 * вернулись: телефон скрытую усыпляет. Возвращает остановку.
 */
export function watchUpdates(
  onReady: () => void,
  unsaved: () => boolean,
  workers: Workers | null | undefined = navigator.serviceWorker,
  page: Page = document,
  reload: () => void = () => location.reload(),
): () => void {
  if (!workers) return () => {};
  let controlled = Boolean(workers.controller);
  let ready = false;
  const renew = () => {
    if (page.visibilityState !== 'hidden') return;
    // Правка обычно лежит и на диске, но он её мог не принять: места нет, хранилище закрыто.
    if (!unsaved() && !page.querySelector(BUSY)) reload();
  };
  const onTakeover = () => {
    if (controlled) {
      ready = true;
      onReady();
      renew();
    }
    controlled = true;
  };
  const onTurn = () => {
    if (ready) {
      renew();
      return;
    }
    void workers
      .getRegistration()
      .then((r) => r?.update())
      // Сети нет — в следующий раз.
      .catch(() => {});
  };
  workers.addEventListener('controllerchange', onTakeover);
  page.addEventListener('visibilitychange', onTurn);
  return () => {
    workers.removeEventListener('controllerchange', onTakeover);
    page.removeEventListener('visibilitychange', onTurn);
  };
}

const ready = createStore(false);

/** Начинает следить, один раз на страницу. `unsaved` — есть правки, которых ещё нет на GitHub. */
export const followUpdates = (unsaved: () => boolean) =>
  watchUpdates(() => ready.set(true), unsaved);

/** true — под открытой страницей уже новая версия сайта. */
export const useUpdateReady = (): boolean => useStore(ready);
