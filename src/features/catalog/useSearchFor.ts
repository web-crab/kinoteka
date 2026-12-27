import { useCatalogPlace } from '../../app/context';
import { searchFor } from '../../shared/domain/place';
import { useGoTo } from './useGoTo';

/** Открывает поиск с запросом: вход в поиск — шаг истории, набор в нём — нет. */
export function useSearchFor(): (q: string) => void {
  const goTo = useGoTo();
  const place = useCatalogPlace();
  return (q) => goTo(searchFor(place, q));
}
