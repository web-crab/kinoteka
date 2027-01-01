import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { usePageFocus } from '../shared/lib/useFocusBack';
import { cx } from '../shared/lib/cx';
import { WAY_OUT } from '../shared/ui/buttonClass';
import {
  EmptyReel,
  EmptyScene,
  WayArrow,
  WHOLE,
} from '../shared/ui/EmptyScene';
import { PAGE } from '../shared/ui/grid';
import { RetryButton } from '../shared/ui/RetryButton';
import { useServices } from './context';
import { hideLoader } from './loader';

/**
 * Страница упала при отрисовке. Стоит на её месте, меню остаётся; другая страница и «Назад»
 * ошибку убирают: это делают границы роутера (`errorComponent` маршрутов и `Kept`).
 */
export function PageError() {
  const services = useServices();
  const refresh = usePageFocus<HTMLButtonElement>();
  const [busy, setBusy] = useState(false);
  // Упала сама оболочка — загрузку убрать больше некому.
  useEffect(() => {
    void hideLoader(services);
  }, [services]);
  return (
    <main className={PAGE}>
      <EmptyScene
        full={WHOLE}
        picture={<EmptyReel />}
        title="Что-то заело"
        note="Обычно помогает обновить страницу"
      >
        <div className="flex flex-wrap justify-center gap-2">
          <RetryButton
            ref={refresh}
            busy={busy}
            onClick={() => {
              setBusy(true);
              location.reload();
            }}
          >
            Обновить
          </RetryButton>
          {/* На самой главной вести некуда. */}
          <Link
            to="/"
            activeOptions={{ exact: true }}
            className={cx(WAY_OUT, 'current:hidden')}
          >
            На главную
            <WayArrow />
          </Link>
        </div>
      </EmptyScene>
    </main>
  );
}
