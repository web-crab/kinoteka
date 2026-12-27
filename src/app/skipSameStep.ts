import type { HistoryLocation } from '@tanstack/react-router';
import {
  readCatalogSearch,
  shownPlace,
  toSearch,
} from '../shared/domain/place';
import type { AppRouter } from './router';
import type { Services } from './services';

/**
 * «Назад» всегда меняет экран. Тег удалили или переименовали — на его шагах стоит последний
 * список, и рядом в истории оказываются два одинаковых места. Такой шаг «Назад» проходит
 * насквозь, а с первого, дальше которого идти некуда, ведёт на главную. Подписывает оболочка,
 * а не `createAppRouter`: увидев подписчика, роутер ждёт, что страница уже нарисована, и не
 * догружает перенаправление с незнакомого адреса. Возвращает отписку.
 */
export function skipSameStep(router: AppRouter, services: Services) {
  const { history, options } = router;
  const home = import.meta.env.BASE_URL;
  /** Место каталога на экране; под окном и листом — null: они закрываются, и экран другой. */
  const shown = (at: HistoryLocation): string | null =>
    at.pathname === home
      ? options.stringifySearch(
          toSearch(
            shownPlace(
              readCatalogSearch(options.parseSearch(at.search)),
              services.view.get(),
              services.catalog.get().catalog,
            ),
          ),
        )
      : null;
  let here = history.location;
  return history.subscribe(({ location, action }) => {
    const left = here;
    here = location;
    if (action.type !== 'BACK') return;
    const place = shown(location);
    if (place === null || place !== shown(left)) return;
    if (history.canGoBack()) history.back();
    else void router.navigate({ to: '/', search: {}, replace: true });
  });
}
