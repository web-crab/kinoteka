import { useRouter } from '@tanstack/react-router';
import { readFind, readKind } from '../../shared/domain/place';

/** Открывает поиск с запросом: вход в поиск — шаг истории, набор в нём — нет. */
export function useSearchFor(): (q: string) => void {
  const router = useRouter();
  return (q) => {
    // Адрес на момент набора, а не последней отрисовки: вторая буква приходит раньше, чем
    // экран узнает о первой, и стала бы ещё одним шагом.
    const { pathname, search } = router.latestLocation;
    const open = pathname === '/search';
    // Щелчок в поле открытого поиска: и на тот же адрес роутер вернул бы страницу наверх.
    if (open && q === (readFind(search).q ?? '')) return;
    void router.navigate({
      to: '/search',
      search: { ...readKind(search), ...(q && { q }) },
      replace: open,
    });
  };
}
