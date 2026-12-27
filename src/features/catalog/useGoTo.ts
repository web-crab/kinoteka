import { useRouter } from '@tanstack/react-router';
import { useServices } from '../../app/context';
import { hasTag } from '../../shared/domain/catalog';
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
 * «Назад» вернёт окно. Тега в адресе больше нет (удалён, переименован) — тоже замена:
 * возвращаться не к чему.
 */
export function useGoTo() {
  const router = useRouter();
  const { view, catalog } = useServices();
  return (to: CatalogPlace) => {
    // Адрес на момент перехода, а не последней отрисовки: вторая буква запроса может прийти
    // раньше, чем экран узнает о первой, и стала бы ещё одним шагом.
    const { pathname, search } = router.latestLocation;
    const here = toPlace(readCatalogSearch(search), view.get());
    const gone =
      here.tag !== undefined && !hasTag(catalog.get().catalog, here.tag);
    void router.navigate({
      to: '/',
      search: toSearch(to),
      replace: pathname === '/' && (gone || samePlace(here, to)),
    });
  };
}
