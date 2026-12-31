import { Link, useRouter } from '@tanstack/react-router';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useCatalog, useServices } from '../../app/context';
import { commitMessage, moveTag } from '../../shared/domain/catalog';
import { tagLabel, tagLists } from '../../shared/domain/filters';
import { readList } from '../../shared/domain/place';
import { cx } from '../../shared/lib/cx';
import { toFullSight } from '../../shared/lib/toFullSight';
import { SIDE_COUNT } from './navRows';
import { RAISED } from '../../shared/ui/plate';

/** Подпись группы в левой колонке; на телефоне её нет. */
const GROUP_LABEL =
  'hidden px-3 pb-1 text-[13px] font-medium text-mauve-400 lg:block tv:text-base';

/**
 * Тег: на телефоне короткая вкладка, в левой колонке строка во всю ширину: имя и счётчик по
 * краям. На телефоне касание ловит и поле ряда под ней: 44 px вместо 36.
 */
const TAG_BUTTON =
  'group relative max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:top-0 max-lg:before:h-11 flex h-9 flex-none items-center gap-1 px-3 text-[15px] font-medium text-mauve-200 active:scale-[0.97] motion-safe:transition-transform lg:h-10 lg:w-full lg:gap-3 lg:rounded-lg tv:h-11 tv:text-lg lg:not-current:hover:bg-mauve-800/60 rounded-full border border-mauve-800 current:border-mauve-100 current:bg-mauve-100 current:text-mauve-950 max-lg:current:font-semibold lg:border-0 lg:current:bg-mauve-800 lg:current:text-mauve-50';

/** Строка под курсором: поднята над соседями и идёт за мышью без задержки. */
const DRAGGED = cx(
  RAISED,
  'z-10 cursor-grabbing bg-mauve-800! text-mauve-50! transition-none!',
);

/** Сколько мышь проходит с нажатой кнопкой, прежде чем щелчок станет перетаскиванием. */
const SLOP = 5;

/** Строка, которую тащат: откуда, куда встанет и где она сейчас. */
interface Drag {
  tag: string;
  from: number;
  to: number;
  /** Сдвиг строки за мышью, в пределах списка. */
  dy: number;
  /** Шаг строк: высота с зазором. */
  step: number;
}

/** Сдвиг строки `i`, пока одну из строк тащат: соседи расступаются на шаг. */
function shiftOf(drag: Drag, i: number): number {
  if (i === drag.from) return drag.dy;
  if (drag.from < i && i <= drag.to) return -drag.step;
  if (drag.to <= i && i < drag.from) return drag.step;
  return 0;
}

/**
 * Теги как списки: открыт один, в нём записи из всех статусов, у каждого счётчик; пустые
 * тоже на месте. На телефоне — ряд под поиском, на компьютере — строки левой колонки; их
 * порядок меняют, перетаскивая строку мышью (в ряду телефона и с пульта порядок не меняют).
 */
export function TagFilter() {
  const services = useServices();
  const { catalog } = useCatalog();
  const tags = tagLists(catalog);
  const ref = useRef<HTMLElement>(null);
  // Новый тег встаёт в конец: ряд телефона и длинная колонка сами долистывают до него.
  // После роутера (`onRendered`), а не в эффекте: на «Назад» он ставит ряд туда, где тот стоял,
  // когда со страницы ушли, а ряд к тому времени отлистали к другому тегу.
  const router = useRouter();
  const shown = useRef<Element>(null);
  useEffect(
    () =>
      router.subscribe('onRendered', () => {
        const now = ref.current?.querySelector('[aria-current]') ?? null;
        // В jsdom прокрутки нет.
        if (now !== shown.current) {
          now?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }
        shown.current = now;
      }),
    [router],
  );

  const [drag, setDrag] = useState<Drag | null>(null);
  // Строка, которую отпустили на новом месте: порядок уже новый, а она ещё там, где её
  // отпустили, и доезжает оттуда. Пока она здесь, строки стоят без анимации: порядок и
  // сдвиги меняются разом, и переход от сдвига к нулю дёрнул бы соседей.
  const [drop, setDrop] = useState<{ tag: string; dy: number } | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    const nav = e.currentTarget;
    // Только мышь и только колонка: ряд телефона листают пальцем.
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (getComputedStyle(nav).flexDirection !== 'column') return;
    const rows = [...nav.querySelectorAll<HTMLElement>('a')];
    const from = rows.findIndex((a) => a.contains(e.target as Node));
    const row = rows[from];
    const [first, second] = rows;
    if (!row || !first || !second) return;
    const names = tags.map((f) => f.tag);
    const tag = names[from];
    if (tag === undefined || names.length !== rows.length) return;
    const pointer = e.pointerId;
    const step = second.offsetTop - first.offsetTop;
    // От верха колонки, а не экрана: прокрутка колонки во время переноса ничего не сбивает.
    const y = (ev: { clientY: number }) =>
      ev.clientY - nav.getBoundingClientRect().top;
    const start = y(e);
    let moved = false;
    // Esc посреди переноса: строка уже на месте, а кнопка мыши ещё нажата.
    let cancelled = false;
    const place = (ev: PointerEvent) => {
      const dy = Math.max(
        -from * step,
        Math.min((rows.length - 1 - from) * step, y(ev) - start),
      );
      return { dy, to: from + Math.round(dy / step) };
    };
    // Слушатели живут, пока кнопка мыши нажата; `stop` снимает их и отпускает указатель.
    let stop = () => {};
    // Назад на своё место: строка и соседи доезжают сами, порядок прежний.
    const giveUp = () => {
      stop();
      if (moved && !cancelled) setDrag(null);
    };
    const onMove = (ev: PointerEvent) => {
      // Кнопку отпустили, а событие об этом не пришло (открылось меню браузера).
      if (!(ev.buttons & 1)) {
        giveUp();
        return;
      }
      if (cancelled || (!moved && Math.abs(y(ev) - start) < SLOP)) return;
      moved = true;
      setDrag({ tag, from, step, ...place(ev) });
    };
    const onUp = (ev: PointerEvent) => {
      stop();
      if (!moved) return;
      // Строка — ссылка, и отпущенная кнопка мыши стала бы щелчком по ней: перенос тега
      // его не открывает.
      const swallow = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, true));
      if (cancelled) return;
      const { dy, to } = place(ev);
      setDrag(null);
      if (to === from) return;
      // Сначала строка стоит на новом месте со сдвигом до точки, где её отпустили, без
      // анимации; после первого кадра сдвиг снимается, и она доезжает.
      setDrop({ tag, dy: dy - (to - from) * step });
      requestAnimationFrame(() => requestAnimationFrame(() => setDrop(null)));
      const rest = names.filter((t) => t !== tag);
      services.catalog.change(
        moveTag(tag, rest[to] ?? null),
        commitMessage.moveTag(tag),
      );
    };
    // Esc возвращает строку на место и дальше не идёт.
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || !moved || cancelled) return;
      ev.preventDefault();
      ev.stopPropagation();
      cancelled = true;
      setDrag(null);
    };
    stop = () => {
      row.removeEventListener('pointermove', onMove);
      row.removeEventListener('pointerup', onUp);
      row.removeEventListener('pointercancel', giveUp);
      row.removeEventListener('lostpointercapture', giveUp);
      window.removeEventListener('keydown', onKey, true);
      if (row.hasPointerCapture(pointer)) row.releasePointerCapture(pointer);
      stopRef.current = null;
    };
    stopRef.current?.();
    // Указатель держит сама строка: движение и отпускание приходят ей, где бы ни была мышь
    // (над карточками, за окном браузера), курсор и наведение остаются её. Щелчок без
    // движения по-прежнему открывает тег: он тоже приходит строке, а она ссылка.
    row.setPointerCapture(pointer);
    row.addEventListener('pointermove', onMove);
    row.addEventListener('pointerup', onUp);
    row.addEventListener('pointercancel', giveUp);
    // Захват пропал без отпускания (строку убрали, браузер забрал указатель).
    row.addEventListener('lostpointercapture', giveUp);
    window.addEventListener('keydown', onKey, true);
    stopRef.current = () => stop();
  };

  return (
    <nav
      ref={ref}
      aria-label="Теги"
      onPointerDown={onPointerDown}
      onFocus={toFullSight}
      // Ссылку браузер тащит и сам, вместе с адресом: здесь строку ведёт только мышь.
      onDragStart={(e) => e.preventDefault()}
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5 lg:select-none"
    >
      <p className={GROUP_LABEL}>Теги</p>
      {tags.map((f, i) => {
        const shift = drag
          ? shiftOf(drag, i)
          : drop?.tag === f.tag
            ? drop.dy
            : 0;
        return (
          <Link
            key={f.tag}
            to="/tag/$tag"
            params={{ tag: f.tag }}
            search={readList}
            activeOptions={{ includeSearch: false }}
            className={cx(
              TAG_BUTTON,
              drag?.tag === f.tag && DRAGGED,
              drop && 'transition-none!',
            )}
            style={shift ? { transform: `translateY(${shift}px)` } : undefined}
          >
            <span
              title={tagLabel(f.tag)}
              className="truncate max-lg:max-w-[50vw] lg:flex-1"
            >
              {tagLabel(f.tag)}
            </span>{' '}
            <span
              className={cx(
                SIDE_COUNT,
                'max-lg:text-[15px] max-lg:group-current:text-mauve-600',
              )}
            >
              {f.count}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
