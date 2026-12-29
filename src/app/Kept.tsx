import {
  CatchBoundary,
  useElementScrollRestoration,
  useLocation,
} from '@tanstack/react-router';
import {
  Activity,
  useEffect,
  useEffectEvent,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { idle } from '../shared/lib/idle';
import { focusLost } from '../shared/lib/useFocusBack';
import { needed, withPage, type KeptPage } from './keptPages';
import { PageError } from './PageError';
import { StartContext, type Start } from './pages';

/**
 * Ставит прокрутку на место страницы. Первой на странице, раньше её сеток: роутер делает это
 * после них, и сетка успела бы нарисовать не те ряды.
 */
function Place(props: { start: Start; y: number }) {
  const { start } = props;
  const place = useEffectEvent(() => {
    window.scrollTo(0, props.y);
  });
  useLayoutEffect(() => {
    place();
  }, [start]);
  return null;
}

/**
 * Обрывает переходы CSS на странице: каждый сразу встаёт в свой конец. Чтение анимаций заодно
 * досчитывает стили, и переход, который начал бы следующий кадр, тоже здесь.
 */
function settle(page: HTMLElement | null) {
  for (const a of page?.getAnimations?.({ subtree: true }) ?? []) {
    if (a instanceof CSSTransition) a.cancel();
  }
}

/** Берёт фокус обратно, когда страницу показывают снова: пульт продолжает с той же карточки. */
function Focus(props: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    // Наведение кончилось, пока страница была спрятана: постер не сжимается на виду.
    settle(root.current);
    if (focusLost()) last.current?.focus({ preventScroll: true });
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
function DropFocus({ shown }: { shown: boolean }) {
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

/** Умеет ли браузер прятать страницу, не забывая её раскладку; в jsdom нет и `supports`. */
const KEEPS_LAYOUT =
  typeof CSS !== 'undefined' &&
  'supports' in CSS &&
  CSS.supports('content-visibility', 'hidden');

/**
 * Страница на своём месте. Отдельно от `Kept`, чтобы шаг на открытой не рисовал спрятанные.
 * `<Activity>` прячет через `display: none`, и браузер забывает стили и
 * раскладку сотен элементов: на «Назад» он считал бы их заново. Поэтому `display` снимается, а
 * страницу прячет `.kept-under` с `content-visibility: hidden`: та же ширина, вне потока,
 * раскладка цела.
 */
function Under<T>(props: {
  kept: KeptPage<T>;
  /** Что показывает адрес; null — другую страницу, а эта спрятана. */
  now: T | null;
  /** Куда адрес возвращает прокрутку. */
  y: number;
  children(page: T): ReactNode;
}) {
  const { kept, now, children } = props;
  const hidden = now === null;
  const root = useRef<HTMLDivElement>(null);
  // Сразу за `<Activity>`, раньше эффектов раскладки: между ними React возвращает фокус и
  // читает прокрутку, браузер раскладывал бы страницу без списка и забывал его.
  useInsertionEffect(() => {
    if (!hidden || !KEEPS_LAYOUT) return;
    const page = root.current?.firstElementChild;
    if (page instanceof HTMLElement) page.style.removeProperty('display');
  }, [hidden]);
  // Отдаёт фокус спрятанной страницы: браузер держит его там ещё кадр, а следующей странице он
  // нужен сейчас (её эффекты идут позже). Не раньше, в уборке эффектов: React увидел бы, что
  // фокус пропал, и вернул бы его спрятанной карточке, обойдя прокрутку всех её предков.
  useLayoutEffect(() => {
    if (!hidden) return;
    const page = root.current;
    const at = document.activeElement;
    if (at instanceof HTMLElement && page?.contains(at)) at.blur();
    // Постер без фокуса сжимается. В спрятанном (`.kept-under`) этот переход не кончался бы, и
    // браузер готовил бы кадр за кадром всё время, пока открыта другая страница.
    settle(page);
  }, [hidden]);
  return (
    <>
      <DropFocus shown={!hidden} />
      <div ref={root} className={hidden ? 'kept-under' : undefined}>
        <Activity mode={hidden ? 'hidden' : 'visible'}>
          <Place start={kept.start} y={props.y} />
          <StartContext value={kept.start}>
            <Focus>
              {/* Ушли со страницы или вернулись на неё — упавшая рисуется снова. */}
              <CatchBoundary getResetKey={() => now} errorComponent={PageError}>
                {children(kept.page)}
              </CatchBoundary>
            </Focus>
          </StartContext>
        </Activity>
      </div>
    </>
  );
}

/**
 * Последние страницы своего вида, до `max`: пока адрес показывает другую, они спрятаны, а не
 * удалены, и «Назад» их не рисует заново (замер на телевизоре 27.12.2026: 200 мс вместо 310).
 * Роутер такого не умеет, поэтому рисует их оболочка, а не маршрут. Держать так стоит только
 * то, куда возвращаются и что дорого рисовать: каталог, похожее и человека.
 */
export function Kept<T>(props: {
  /** Что показывает адрес; null — другую страницу. */
  now: T | null;
  /** Сколько мест помнить вместе с открытым. */
  max?: number;
  /** Место страницы: другой тип, вкладка или запрос — то же место; без него место одно. */
  pathOf?(page: T): string;
  /** Место у каждого открытия своё: ушли со страницы «Назад» — вернуться в неё уже нечем. */
  once?: boolean;
  /** Другое место, а страница та же: тег переименовали. */
  moved?(from: T, to: T): boolean;
  /** Переход, который прокрутку не трогает (`resetScroll: false`): вкладка, порядок. */
  still(from: T, to: T): boolean;
  children(page: T): ReactNode;
}) {
  const { now, max = 1, pathOf = () => '', once } = props;
  const saved = useElementScrollRestoration({ getElement: () => window });
  const y = saved?.scrollY ?? 0;
  // Номер шага истории ведёт роутер (по нему же работает его `useCanGoBack`).
  const step = useLocation({ select: (at) => at.state.__TSR_index });
  const [last, setLast] = useState<readonly KeptPage<T>[]>([]);
  const path = now === null ? null : pathOf(now);
  const pages =
    now === null || path === null
      ? last
      : withPage(last, { path, page: now, y, step }, props);
  if (pages !== last) setLast(pages);
  // Лишняя страница уходит, когда новая уже на экране: удаление целой страницы в одном кадре с
  // новой задерживало её на телевизоре на 30–40 мс (замер 29.12.2026).
  const tidy = useEffectEvent(() => {
    setLast((all) => needed(all, { path, step }, { max, once }));
  });
  useEffect(() => {
    idle(() => tidy());
  }, [pages, path, step]);
  return pages.map((p) => {
    const shown = p.path === path;
    return (
      <Under key={p.key} kept={p} now={shown ? now : null} y={shown ? y : 0}>
        {props.children}
      </Under>
    );
  });
}
