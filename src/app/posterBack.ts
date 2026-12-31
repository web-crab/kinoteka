import type { AppRouter } from './router';

const FLIGHT = 300;
/** Своя кривая: с общей постер за 40 мс проходил полпути, и глаз видел скачок. */
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

/** Видно больше половины: иначе лететь неоткуда или некуда. Спрятанное (`Kept`) не в счёт. */
function seen(el: Element | null | undefined): el is HTMLElement {
  if (!(el instanceof HTMLElement) || el.closest('.kept-under')) return false;
  const r = el.getBoundingClientRect();
  const high = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
  const wide = Math.min(r.right, innerWidth) - Math.max(r.left, 0);
  return r.width > 0 && high > r.height / 2 && wide > r.width / 2;
}

/**
 * Карточка фильма: та, с которой ушли (`Kept` вернул ей фокус), иначе первая такая на экране.
 * Ушли со слайда карусели — постера там нет, и лететь некуда.
 */
function cardOf(href: string) {
  const last = document.activeElement;
  const links =
    last?.getAttribute('href') === href
      ? [last]
      : document.querySelectorAll(`main a[href="${href}"]`);
  return [...links].find((a) => seen(a.querySelector('[data-frame]')));
}

/**
 * Копия постера карточки с плашками и уголком едет на неё от места `from`. Возвращает то, что
 * обрывает полёт.
 */
function fly(from: DOMRect, card: Element) {
  const parts = [
    ...(card.parentElement?.querySelectorAll('[data-frame], [data-corner]') ??
      []),
  ];
  const to = parts[0]!.getBoundingClientRect();
  const copy = document.createElement('div');
  copy.ariaHidden = 'true';
  copy.className =
    'pointer-events-none absolute z-[5] flex origin-top-left flex-col';
  // Место в документе, а не на экране: прокрутили посреди полёта — постер едет со страницей.
  copy.style.left = `${to.left + scrollX}px`;
  copy.style.top = `${to.top + scrollY}px`;
  copy.style.width = `${to.width}px`;
  copy.append(...parts.map((part) => part.cloneNode(true)));
  document.body.append(copy);
  const flight = copy.animate(
    {
      transform: [
        `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`,
        'none',
      ],
    },
    { duration: FLIGHT, easing: EASE },
  );
  const along = [
    // Плашки и уголок проступают в пути.
    ...[...copy.querySelectorAll(':has(> img) ~ *, [data-corner]')].map((el) =>
      el.animate({ opacity: [0, 1] }, FLIGHT),
    ),
    // Пока он в пути, место пустое.
    ...parts.map((part) =>
      part.animate({ visibility: ['hidden', 'hidden'] }, FLIGHT),
    ),
    // Курсор уже на карточке: она растёт под ним на глазах, а не стоит выросшей.
    card.querySelector('img')?.animate([{ scale: 1, offset: 0 }], {
      delay: FLIGHT,
      duration: 200,
      fill: 'backwards',
    }),
  ];
  const done = () => copy.remove();
  void flight.finished.then(done, done);
  return () => {
    flight.cancel();
    if (copy.isConnected) for (const a of along) a?.cancel();
  };
}

/**
 * «Назад» с фильма: постер из шапки едет на свою карточку. Страница сменяется сразу, поверх неё
 * летит копия — один слой, только `transform`. Не View Transitions, хотя с ними короче: телевизор
 * снимал старую и новую страницы, и карточка появлялась на 356 мс вместо 182 (замер 30.12.2026).
 * Открывается фильм без движения (решение пользователя 30.12.2026).
 *
 * Роутер зовёт `startViewTransition` вокруг каждой смены страницы: до неё виден старый постер,
 * после — карточка.
 */
export function installPosterBack(router: AppRouter) {
  let back = false;
  let gesture = false;
  let stop: (() => void) | undefined;
  // У жеста браузера (iPhone, свайп от края) движение своё.
  window.addEventListener(
    'popstate',
    (e) => {
      gesture = e.hasUAVisualTransition;
    },
    true,
  );
  router.history.subscribe(({ action }) => {
    back = action.type === 'BACK';
  });
  router.startViewTransition = async (update) => {
    // Ушли посреди полёта: на следующей странице постеру делать нечего.
    stop?.();
    stop = undefined;
    const path = router.state.resolvedLocation?.pathname ?? '';
    const head = document.querySelector(
      'main.page:not(.kept-under *) button [data-frame]',
    );
    const from =
      back &&
      !gesture &&
      /^\/(movie|tv)\/\d+$/.test(path) &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      seen(head) &&
      head.getBoundingClientRect();
    await update();
    const card = from && cardOf(import.meta.env.BASE_URL + path.slice(1));
    if (card) stop = fly(from, card);
  };
}
