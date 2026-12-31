import { useRouter } from '@tanstack/react-router';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useCards } from '../shared/cards';
import { shuffled } from '../shared/domain/screensaver';
import type { Item } from '../shared/domain/types';
import { cx } from '../shared/lib/cx';
import { useWide } from '../shared/lib/useWide';
import { INPUTS, watchIdle } from '../shared/lib/watchIdle';
import { useScreensaverTitles } from '../shared/screensaver';
import { useStills } from '../shared/title';
import { openModal } from '../shared/ui/layers';
import { RatingStar } from '../shared/ui/RatingStar';
import { titleSize } from '../shared/ui/titleSize';
import { useServices } from './context';
import { DEV, START } from './dev';
import { useOpenTitle } from './pages';

/** Столько без ввода — и появляются кадры. */
export const IDLE = 5 * 60 * 1000;
/** Столько стоит кадр. */
const SHOW = 12_000;
/** Столько ждём кадры записи, потом берём следующую. */
const WAIT = 4000;
/** За столько кадры сменяют друг друга (то же число в классе ниже). */
const CROSS = 1600;
/** Столько записей подряд без кадров до первого — в этот раз заставки нет. */
const TRIES = 12;
/** Указатель, сдвинутый меньше, стоял на месте: мышь на столе дрожит. */
const NUDGE = 12;
/** Сколько раз каждая запись была на заставке с загрузки страницы. */
const times = new Map<string, number>();

interface Frame {
  /** Номер кадра: одна картинка дважды — два кадра. */
  n: number;
  item: Item;
  path: string;
}

/**
 * Раздаёт кадры: записи по одной, в данном порядке, по кадру каждой (`useStills`, запрос
 * самого окна). Запись стоит `SHOW`; ту, у которой кадров нет, ждём `WAIT` и пропускаем,
 * прежний кадр пока остаётся. До первого кадра null; `giveUp` — если до него кадров не было
 * у `TRIES` записей подряд.
 */
function useFrames(order: readonly Item[], giveUp: () => void): Frame | null {
  const [at, setAt] = useState(0);
  const [frame, setFrame] = useState<Frame | null>(null);
  const item = order[at % order.length]!;
  const stills = useStills(item.media, item.tmdb);
  const known = stills.length > 0;
  // Первый кадр записи (лучший у TMDB); в каждый следующий раз — следующий.
  if (known && frame?.n !== at) {
    const seen = times.get(item.id) ?? 0;
    setFrame({ n: at, item, path: stills[seen % stills.length]! });
  }
  const next = useEffectEvent(() => {
    if (known) times.set(item.id, (times.get(item.id) ?? 0) + 1);
    if (!frame && at + 1 >= Math.min(TRIES, order.length)) giveUp();
    else setAt(at + 1);
  });
  useEffect(() => {
    const timer = setTimeout(next, known ? SHOW : WAIT);
    return () => clearTimeout(timer);
  }, [at, known]);
  return frame;
}

/**
 * Затемнение под словами: от угла, где они стоят, а не по всей ширине, — светлый кадр не
 * становится серым.
 */
const SHADE = {
  backgroundImage:
    'linear-gradient(to top, rgb(0 0 0 / 0.7), rgb(0 0 0 / 0.4) 18%, transparent 45%), radial-gradient(ellipse 75% 70% at 0% 100%, rgb(0 0 0 / 0.85), rgb(0 0 0 / 0.55) 45%, transparent)',
};

/**
 * Кадр с названием, оценкой, главным жанром и длиной: проступает поверх прежнего и медленно
 * растёт. Название — самое крупное на экране, как в окне (`titleSize`). Слова — кнопка в
 * страницу записи; под указателем они чуть растут, и за ними встаёт едва видная размытая плашка.
 */
function Layer(props: {
  frame: Frame;
  top: boolean;
  onOpen(item: Item): void;
}) {
  const { backend } = useServices();
  const { item, path } = props.frame;
  const [loaded, setLoaded] = useState(false);
  // w1920 нет в документации TMDB, и он может пропасть: тогда остаётся оригинал.
  const [lost, setLost] = useState(false);
  const card = useCards([item]).cards[0]!;
  return (
    <div
      inert={!props.top}
      className={cx(
        'absolute inset-0 transition-opacity duration-[1600ms] ease-in-out motion-reduce:transition-none',
        loaded ? 'opacity-100' : 'opacity-0',
      )}
    >
      <img
        alt=""
        // Весь экран: телевизору хватает w1920 (w1280 на нём мылит). Оригинал, до 3840 px,
        // занял бы вчетверо больше памяти, 32 МБ на кадр: он — плотному экрану компьютера.
        src={backend.imageUrl(path, 'original')}
        srcSet={
          lost
            ? undefined
            : `${backend.imageUrl(path, 'w1920')} 1920w, ${backend.imageUrl(path, 'original')} 3840w`
        }
        sizes="100vw"
        className="size-full object-cover"
        onError={() => setLost(true)}
        onLoad={(e) => {
          setLoaded(true);
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          // В jsdom анимаций нет.
          e.currentTarget.animate?.(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }],
            { duration: SHOW + 2 * CROSS, fill: 'forwards' },
          );
        }}
      />
      <div style={SHADE} className="absolute inset-0" />
      <button
        type="button"
        data-saver-title
        className="group absolute bottom-[calc(6vh-1.4vw)] left-[3.6vw] max-w-[92vw] origin-bottom-left rounded-[1.4vw] p-[1.4vw] text-left outline-none will-change-transform hover:scale-[1.05] motion-safe:transition-transform motion-safe:duration-500"
        onClick={() => props.onOpen(item)}
      >
        <span className="absolute inset-0 rounded-[inherit] bg-mauve-950/8 opacity-0 backdrop-blur-sm transition-opacity duration-500 group-hover:opacity-100" />
        <span className={cx('relative block', titleSize(item.title))}>
          {item.title}
        </span>
        <span className="relative mt-[0.5em] flex items-center gap-[1em] text-[clamp(16px,1.5vw,28px)] font-medium text-mauve-50 tabular-nums">
          {typeof card.rating === 'number' && (
            <span className="flex items-center gap-[0.35em]">
              <RatingStar rating={card.rating} size="0.9em" />
              {card.rating.toFixed(1)}
            </span>
          )}
          {card.genreLine && <span>{card.genreLine}</span>}
          {/* Полностью, как в окне: «2 сезона, 18 серий». */}
          {card.more && <span>{card.more}</span>}
        </span>
      </button>
    </div>
  );
}

/**
 * Кадры поверх всего: модальный <dialog>, поэтому страница под ним не получает ни клавиш, ни
 * щелчков, и шага истории нет. Закрываясь, возвращает фокус, где он был (пульт продолжает с
 * той же карточки).
 */
function Frames(props: {
  frame: Frame;
  /** Указатель сдвинули: он виден. */
  pointing: boolean;
  onOpen(item: Item): void;
}) {
  const { frame } = props;
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Прежний кадр остаётся под новым, пока тот проступает.
  const [layers, setLayers] = useState([frame]);
  if (layers.at(-1) !== frame) setLayers([layers.at(-1)!, frame]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const before = document.activeElement;
    const close = openModal(dialog);
    return () => {
      close();
      if (before instanceof HTMLElement && before.isConnected) {
        before.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Заставка"
      className={cx(
        'sheet overflow-hidden bg-black',
        !props.pointing && 'cursor-none',
      )}
      onCancel={(e) => e.preventDefault()}
    >
      {layers.map((f) => (
        <Layer key={f.n} frame={f} top={f === frame} onOpen={props.onOpen} />
      ))}
    </dialog>
  );
}

/**
 * Полсекунды остаток ввода, который закрыл кадры (отпущенная клавиша, щелчок), не достаётся
 * никому.
 */
function swallowTail() {
  const eat = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const tail = ['keyup', 'keypress', 'pointerup', 'mouseup', 'click'];
  for (const type of tail) window.addEventListener(type, eat, true);
  setTimeout(() => {
    for (const type of tail) window.removeEventListener(type, eat, true);
  }, 500);
}

/**
 * Кадры по очереди до первого ввода; он достаётся только заставке: OK (Enter) и щелчок по
 * названию открывают страницу записи, остальное лишь закрывает. Движение указателя не закрывает
 * ничего: ему ещё идти до названия.
 */
function Running(props: { order: readonly Item[]; onClose(): void }) {
  const { onClose } = props;
  const frame = useFrames(props.order, onClose);
  const [pointing, setPointing] = useState(false);
  const open = useOpenTitle();
  const openTitle = (item: Item) => {
    onClose();
    open(item);
  };
  const onInput = useEffectEvent((e: Event, from: { x: number; y: number }) => {
    if (e instanceof MouseEvent && e.type === 'pointermove') {
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) >= NUDGE) {
        setPointing(true);
      }
      return;
    }
    // До первого кадра страницу ничто не закрывает: ввод — её.
    if (!frame) return onClose();
    // Его щелчок открывает страницу.
    if (e.target instanceof Element && e.target.closest('[data-saver-title]')) {
      if (!(e instanceof KeyboardEvent)) return;
    }
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
    swallowTail();
    if (e instanceof KeyboardEvent && e.key === 'Enter') openTitle(frame.item);
    else onClose();
  });

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    const listener = (e: Event) => {
      if (e instanceof MouseEvent && !from) {
        from = { x: e.clientX, y: e.clientY };
      }
      onInput(e, from ?? { x: 0, y: 0 });
    };
    for (const type of INPUTS) window.addEventListener(type, listener, true);
    return () => {
      for (const type of INPUTS) {
        window.removeEventListener(type, listener, true);
      }
    };
  }, []);

  return (
    frame && <Frames frame={frame} pointing={pointing} onOpen={openTitle} />
  );
}

/**
 * Заставка: после `IDLE` без ввода — кадры записей из «Напотом» во весь экран, один за
 * другим; OK или щелчок по названию открывает запись, любой другой ввод закрывает. На
 * компьютере и телевизоре (широкая раскладка): телефон гасит экран сам. Не маршрут: шага
 * истории нет.
 */
export function Screensaver() {
  const wide = useWide();
  const router = useRouter();
  const titles = useScreensaverTitles();
  const [order, setOrder] = useState<readonly Item[] | null>(null);
  const start = useEffectEvent(() => {
    // Плеер трейлера — чужое окно: ввод в нём сюда не доходит, и смотрящий кажется ушедшим.
    if (router.state.matches.at(-1)?.routeId.endsWith('/trailer')) return;
    if (titles.length) setOrder(shuffled(titles));
  });
  const idle = order === null;
  useEffect(() => {
    if (!wide || !idle) return;
    const stop = watchIdle(IDLE, start);
    if (DEV) window.addEventListener(START, start);
    return () => {
      stop();
      window.removeEventListener(START, start);
    };
  }, [wide, idle]);
  return order && <Running order={order} onClose={() => setOrder(null)} />;
}
