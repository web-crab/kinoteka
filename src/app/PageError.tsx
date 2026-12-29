import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';
import { usePageFocus } from '../shared/lib/useFocusBack';
import { Button } from '../shared/ui/Button';
import { buttonClass } from '../shared/ui/buttonClass';
import { EmptyState } from '../shared/ui/EmptyState';
import { PAGE } from '../shared/ui/grid';
import { useServices } from './context';
import { hideLoader } from './loader';

/**
 * Страница упала при отрисовке. Стоит на её месте, меню остаётся; другая страница и «Назад»
 * ошибку убирают: это делают границы роутера (`errorComponent` маршрутов и `Kept`).
 */
export function PageError() {
  const services = useServices();
  const refresh = usePageFocus<HTMLButtonElement>();
  // Упала сама оболочка — загрузку убрать больше некому.
  useEffect(() => {
    void hideLoader(services);
  }, [services]);
  return (
    <main className={PAGE}>
      <EmptyState
        title="Страница сломалась"
        action={
          <>
            <Button ref={refresh} onClick={() => location.reload()}>
              Обновить страницу
            </Button>
            {/* На самой главной вести некуда. */}
            <Link
              to="/"
              activeOptions={{ exact: true }}
              className={buttonClass('ghost', 'current:hidden')}
            >
              На главную
            </Link>
          </>
        }
      >
        Обычно помогает её обновить
      </EmptyState>
    </main>
  );
}
