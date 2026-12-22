import { Star } from 'lucide-react';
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
import { sheetStack } from '../shared/ui/layers';
import { useServices } from './context';

/** Without input for this long, the frames come. */
export const IDLE = 5 * 60 * 1000;
/** A frame stays this long. */
const SHOW = 12_000;
/** A title's frames are waited for this long, then the next title is tried. */
const WAIT = 4000;
/** The frames cross in this time (the class below says the same). */
const CROSS = 1600;
/** So many titles in a row without frames before the first one: no screensaver this time. */
const TRIES = 12;
/** A pointer that moved less than this did not move: a mouse on a table trembles. */
const NUDGE = 12;
const KEY = 'screensaver';

interface Frame {
  /** Counts the frames: the same picture twice is two frames. */
  n: number;
  item: Item;
  path: string;
}

/**
 * Deals the frames: one title at a time, in the given order, a random frame of each. The
 * title after the one on screen is asked ahead (`useStills`, the window's own query), so a
 * frame changes for one that is already known; a title without frames is passed over.
 * Null until the first frame; `giveUp` when `TRIES` titles in a row had none before it.
 */
function useFrames(order: readonly Item[], giveUp: () => void): Frame | null {
  const [at, setAt] = useState(0);
  const [frame, setFrame] = useState<Frame | null>(null);
  const next = order[at % order.length]!;
  const stills = useStills(next.media, next.tmdb);
  const times = useRef({ asked: 0, shown: 0, misses: 0 });

  useEffect(() => {
    times.current.asked = performance.now();
  }, [at]);

  const step = useEffectEvent(() => {
    const t = times.current;
    if (stills.length) {
      const path = stills[Math.floor(Math.random() * stills.length)]!;
      setFrame({ n: at, item: next, path });
      t.shown = performance.now();
      t.misses = 0;
    } else if (!frame && ++t.misses >= Math.min(TRIES, order.length)) {
      giveUp();
      return;
    }
    setAt(at + 1);
  });
  const known = stills.length > 0;
  const shown = frame !== null;
  useEffect(() => {
    const t = times.current;
    const due = Math.max(
      shown ? t.shown + SHOW : 0,
      known ? 0 : t.asked + WAIT,
    );
    const timer = setTimeout(step, Math.max(0, due - performance.now()));
    return () => clearTimeout(timer);
  }, [at, known, shown]);

  return frame;
}

/** One frame with its poster, title, score, years, length and genres: it comes over the one before by opacity, and drifts by scale. */
function Layer(props: { frame: Frame }) {
  const { backend } = useServices();
  const { item, path } = props.frame;
  const [loaded, setLoaded] = useState(false);
  const card = useCards([item]).cards[0]!;
  return (
    <div
      className={cx(
        'absolute inset-0 transition-opacity duration-[1600ms] ease-in-out motion-reduce:transition-none',
        loaded ? 'opacity-100' : 'opacity-0',
      )}
    >
      <img
        alt=""
        src={backend.imageUrl(path, 'w1280')}
        className="size-full object-cover"
        onLoad={(e) => {
          setLoaded(true);
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          // jsdom has no animations.
          e.currentTarget.animate?.(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }],
            { duration: SHOW + 2 * CROSS, fill: 'forwards' },
          );
        }}
      />
      <div
        style={{
          backgroundImage:
            'linear-gradient(to top, rgb(0 0 0 / 0.75), transparent 48%)',
        }}
        className="absolute inset-0"
      />
      <div className="absolute right-[5vw] bottom-[6vh] left-[5vw] flex items-end gap-[2vw]">
        {item.poster && (
          <img
            alt=""
            src={backend.imageUrl(item.poster, 'w342')}
            className="aspect-2/3 h-[26vh] flex-none rounded-[0.9vw] object-cover shadow-2xl shadow-black/60"
          />
        )}
        <div className="min-w-0">
          <p className="font-display text-[clamp(22px,2.6vw,44px)] leading-tight font-bold text-mauve-50">
            {item.title}
          </p>
          <p className="mt-[0.5em] flex items-center gap-[1em] text-[clamp(15px,1.4vw,24px)] font-semibold text-mauve-200 tabular-nums">
            {typeof card.rating === 'number' && (
              <span className="flex items-center gap-[0.35em]">
                <Star
                  aria-hidden="true"
                  size="0.9em"
                  strokeWidth={1}
                  className="fill-current text-accent"
                />
                {card.rating.toFixed(1)}
              </span>
            )}
            <span>{card.line}</span>
          </p>
          {card.genreLine && (
            <p className="mt-[0.35em] text-[clamp(14px,1.25vw,22px)] font-semibold text-mauve-400">
              {card.genreLine}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The frames over everything: a modal <dialog>, so the page under it gets no key and no
 * click, and no step of history. On closing the focus goes back where it was (the remote
 * goes on from the same card).
 */
function Frames(props: { frame: Frame }) {
  const { frame } = props;
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The frame before stays under the new one while that comes.
  const [layers, setLayers] = useState([frame]);
  if (layers.at(-1) !== frame) setLayers([layers.at(-1)!, frame]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const before = document.activeElement;
    if (!dialog.open) dialog.showModal();
    // The window's Esc waits while a dialog is over it.
    sheetStack.set((stack) => [...stack, KEY]);
    return () => {
      sheetStack.set((stack) => stack.filter((x) => x !== KEY));
      if (dialog.open) dialog.close();
      if (before instanceof HTMLElement && before.isConnected) {
        before.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Заставка"
      className="sheet cursor-none overflow-hidden bg-black"
      onCancel={(e) => e.preventDefault()}
    >
      {layers.map((f) => (
        <Layer key={f.n} frame={f} />
      ))}
    </dialog>
  );
}

/** For half a second the rest of the input that closed the frames (the key's release, the click) is nobody's. */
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

/** The frames in turn until any input; that input is the screensaver's alone. */
function Running(props: { order: readonly Item[]; onClose(): void }) {
  const { onClose } = props;
  const frame = useFrames(props.order, onClose);
  const covering = frame !== null;

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    const onInput = (e: Event) => {
      if (e instanceof MouseEvent && e.type === 'pointermove') {
        from ??= { x: e.clientX, y: e.clientY };
        if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < NUDGE) return;
      }
      // Before the first frame nothing covers the page: the input is the page's.
      if (covering) {
        if (e.cancelable) e.preventDefault();
        e.stopImmediatePropagation();
        swallowTail();
      }
      onClose();
    };
    for (const type of INPUTS) window.addEventListener(type, onInput, true);
    return () => {
      for (const type of INPUTS) {
        window.removeEventListener(type, onInput, true);
      }
    };
  }, [covering, onClose]);

  return frame && <Frames frame={frame} />;
}

/**
 * The screensaver: after `IDLE` without input, frames of the titles that wait to be watched,
 * the whole screen, one after another; any input closes it. On a computer and a TV (the wide
 * layout): a phone dims its screen itself. Not a route: no step of history.
 */
export function Screensaver() {
  const wide = useWide();
  const titles = useScreensaverTitles();
  const [order, setOrder] = useState<readonly Item[] | null>(null);
  const start = useEffectEvent(() => {
    if (titles.length) setOrder(shuffled(titles));
  });
  const idle = order === null;
  useEffect(() => {
    if (wide && idle) return watchIdle(IDLE, start);
  }, [wide, idle]);
  return order && <Running order={order} onClose={() => setOrder(null)} />;
}
