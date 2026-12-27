import { useRouter } from '@tanstack/react-router';
import { useServices } from '../../app/context';
import {
  readCatalogSearch,
  samePlace,
  toPlace,
  toSearch,
  type CatalogPlace,
} from '../../shared/domain/place';

/**
 * Переход к месту каталога. Другое место — шаг истории, то же с другим типом, фильтрами,
 * порядком или запросом — замена адреса (`samePlace`). Из окна в каталог — всегда шаг:
 * «Назад» вернёт окно. `replace` — когда прежнего места больше нет (тег переименован или
 * удалён).
 */
export function useGoTo() {
  const router = useRouter();
  const { view } = useServices();
  return (to: CatalogPlace, opts: { replace?: boolean } = {}) => {
    // Адрес на момент перехода, а не последней отрисовки: вторая буква запроса может прийти
    // раньше, чем экран узнает о первой, и стала бы ещё одним шагом.
    const { pathname, search } = router.latestLocation;
    const here = toPlace(readCatalogSearch(search), view.get());
    void router.navigate({
      to: '/',
      search: toSearch(to),
      replace: opts.replace ?? (pathname === '/' && samePlace(here, to)),
    });
  };
}
