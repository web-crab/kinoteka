import { deepEqual, useElementScrollRestoration } from '@tanstack/react-router';
import {
  Activity,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { focusLost } from '../shared/lib/useFocusBack';

/**
 * Ставит прокрутку на место шага истории. Первой на странице, раньше её сеток: роутер делает
 * это после них, и сетка успела бы нарисовать не те ряды. Только когда место открывают: что
 * делать с прокруткой, когда на нём меняется тип или вкладка, решает роутер (`resetScroll`).
 */
function Place(props: { path: string; y: number }) {
  const { path } = props;
  const place = useEffectEvent(() => {
    window.scrollTo(0, props.y);
  });
  useLayoutEffect(() => {
    place();
  }, [path]);
  return null;
}

/**
 * Отдаёт фокус, когда страницу прячут, и берёт его обратно, когда показывают снова: пульт
 * продолжает с той же карточки.
 */
function Focus(props: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const page = root.current;
    if (focusLost()) last.current?.focus({ preventScroll: true });
    return () => {
      // В спрятанном браузер держит фокус ещё кадр: следующей странице он нужен сейчас.
      const at = document.activeElement;
      if (at instanceof HTMLElement && page?.contains(at)) at.blur();
    };
  }, []);
  return (
    <div
      ref={root}
      className="contents"
      onFocus={(e) => {
        last.current = e.target;
      }}
    >
      {props.children}
    </div>
  );
}

/**
 * Снимает фокус с уходящей страницы, пока на экране только она. Иначе React сперва покажет
 * спрятанную, потом удалит прежнюю вместе с фокусом, и браузер ради него разложит обе. Стоит
 * перед `<Activity>`: уборка эффектов идёт по порядку соседей. Она — часть самой смены
 * страниц, поэтому несостоявшийся переход, сезон и кадры фокуса не трогают.
 */
function LetGo({ shown }: { shown: boolean }) {
  useLayoutEffect(() => {
    if (shown) return;
    return () => {
      // Фокус в шапке остаётся: она никуда не уходит.
      const at = document.activeElement;
      if (at instanceof HTMLElement && at.closest('main')) at.blur();
    };
  }, [shown]);
  return null;
}

/**
 * Последняя страница своего вида: пока адрес показывает другую, она спрятана, а не удалена,
 * и «Назад» её не рисует заново (замер на телевизоре 27.12.2026: 200 мс вместо 310). Роутер
 * такого не умеет, поэтому рисует её оболочка, а не маршрут. Держать так стоит только то,
 * куда возвращаются и что дорого рисовать: каталог и человека.
 */
export function Kept<T>(props: {
  /** Что показывает адрес; null — другую страницу. */
  now: T | null;
  /** Место страницы: другой тип или вкладка — то же место. */
  pathOf(page: T): string;
  children(page: T): ReactNode;
}) {
  const { now } = props;
  const [last, setLast] = useState(now);
  // Вернулись к тому же — страница остаётся как есть, ни одна карточка не рисуется заново.
  if (now !== null && !deepEqual(now, last)) setLast(now);
  const saved = useElementScrollRestoration({ getElement: () => window });
  return (
    <>
      <LetGo shown={now !== null} />
      {last !== null && (
        <Activity mode={now === null ? 'hidden' : 'visible'}>
          <Place path={props.pathOf(last)} y={saved?.scrollY ?? 0} />
          <Focus>{props.children(last)}</Focus>
        </Activity>
      )}
    </>
  );
}
