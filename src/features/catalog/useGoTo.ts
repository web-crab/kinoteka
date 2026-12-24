import { useNavigate } from '@tanstack/react-router';
import { toSearch, type CatalogPlace } from '../../shared/domain/place';

/** Переход к месту каталога из кода: как `PlaceLink`, заменяет адрес, шага истории нет. */
export function useGoTo() {
  const navigate = useNavigate();
  return (to: CatalogPlace) =>
    void navigate({ to: '/', search: toSearch(to), replace: true });
}
