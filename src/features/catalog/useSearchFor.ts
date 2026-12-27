import { useRouter } from '@tanstack/react-router';
import { useCatalogPlace } from '../../app/context';
import { searchFor } from '../../shared/domain/place';
import { useGoTo } from './useGoTo';

/** Открывает поиск с запросом: вход в поиск — шаг истории, набор в нём — нет. */
export function useSearchFor(): (q: string) => void {
  const goTo = useGoTo();
  const router = useRouter();
  const place = useCatalogPlace();
  return (q) => {
    // Щелчок в поле уже открытого поиска: роутер и на тот же адрес загрузил бы страницу
    // заново и вернул её наверх. Над окном щелчок ведёт в каталог.
    const open = router.latestLocation.pathname === '/' && place.searching;
    if (open && place.q === q) return;
    goTo(searchFor(place, q));
  };
}
