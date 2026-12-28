import { Link } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { focusLost } from '../shared/lib/useFocusBack';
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
  const refresh = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Упавшее унесло фокус с собой: пульт начинает с кнопки.
    if (focusLost()) refresh.current?.focus({ preventScroll: true });
    // Упала сама оболочка, и загрузку убрать больше некому.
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
