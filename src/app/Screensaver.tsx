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
import { titleTo, useOpen } from './overlay';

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
/** How many times each title has been on the screensaver since the page was loaded. */
const times = new Map<string, number>();

interface Frame {
  /** Counts the frames: the same picture twice is two frames. */
  n: number;
  item: Item;
  path: string;
}

/**
 * Deals the frames: one title at a time, in the given order, a frame of each (`useStills`,
 * the window's own query). A title stays `SHOW`; one without frames is waited for `WAIT`
 * and passed over, the frame before it staying meanwhile. Null until the first frame;
 * `giveUp` when `TRIES` titles in a row had none before it.
 */
function useFrames(order: readonly Item[], giveUp: () => void): Frame | null {
  const [at, setAt] = useState(0);
  const [frame, setFrame] = useState<Frame | null>(null);
  const item = order[at % order.length]!;
  const stills = useStills(item.media, item.tmdb);
  const known = stills.length > 0;
  // A title's first frame (TMDB's best); each time it comes again, its next one.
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
 * One frame with its title, score, years, length and genres: it comes over the one before by
 * opacity, and drifts by scale. The words are a button to the title's window; under the
 * pointer they grow a little and a faint blurred plate comes behind them.
 */
function Layer(props: {
  frame: Frame;
  top: boolean;
  onOpen(item: Item): void;
}) {
  const { backend } = useServices();
  const { item, path } = props.frame;
  const [loaded, setLoaded] = useState(false);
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
        // The whole screen of a TV: the original, a width of 1280 is soft on it.
        src={backend.imageUrl(path, 'original')}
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
            'linear-gradient(to top, rgb(0 0 0 / 0.75), transparent 40%)',
        }}
        className="absolute inset-0"
      />
      <button
        type="button"
        data-saver-title
        className="group absolute bottom-[calc(6vh-1.2vw)] left-[3.8vw] max-w-[92vw] rounded-[1.2vw] p-[1.2vw] origin-bottom-left text-left outline-none hover:scale-[1.07] active:scale-[0.98] motion-safe:transition-transform"
        onClick={() => props.onOpen(item)}
      >
        <span className="absolute inset-0 rounded-[inherit] bg-mauve-950/25 opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100" />
        <span className="relative block font-display text-[clamp(22px,2.6vw,44px)] leading-tight font-bold text-mauve-50">
          {item.title}
        </span>
        <span className="relative mt-[0.5em] flex items-center gap-[1em] text-[clamp(15px,1.4vw,24px)] font-semibold text-mauve-200 tabular-nums">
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
          {/* In full, as the window has it: «2 сезона, 18 серий». */}
          <span>{[card.years, card.more].filter(Boolean).join(', ')}</span>
        </span>
        {card.genreLine && (
          <span className="relative mt-[0.35em] block text-[clamp(14px,1.25vw,22px)] font-semibold text-mauve-400">
            {card.genreLine}
          </span>
        )}
      </button>
    </div>
  );
}

/**
 * The frames over everything: a modal <dialog>, so the page under it gets no key and no
 * click, and no step of history. On closing the focus goes back where it was (the remote
 * goes on from the same card).
 */
function Frames(props: {
  frame: Frame;
  /** The pointer has moved: it is shown. */
  pointing: boolean;
  onOpen(item: Item): void;
}) {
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

/**
 * The frames in turn until an input, which is the screensaver's alone: OK (Enter) or a click
 * on the title opens that title's window, anything else only closes. A pointer that moves
 * closes nothing: it has the title to reach.
 */
function Running(props: { order: readonly Item[]; onClose(): void }) {
  const { onClose } = props;
  const frame = useFrames(props.order, onClose);
  const [pointing, setPointing] = useState(false);
  const open = useOpen();
  const openTitle = (item: Item) => {
    onClose();
    open(titleTo(item), item);
  };
  const onInput = useEffectEvent((e: Event, from: { x: number; y: number }) => {
    if (e instanceof MouseEvent && e.type === 'pointermove') {
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) >= NUDGE) {
        setPointing(true);
      }
      return;
    }
    // Before the first frame nothing covers the page: the input is the page's.
    if (!frame) return onClose();
    // Its click opens the window.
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
      if (e instanceof MouseEvent) from ??= { x: e.clientX, y: e.clientY };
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
 * The screensaver: after `IDLE` without input, frames of the titles that wait to be watched,
 * the whole screen, one after another; OK or a click on the title opens it, any other input
 * closes. On a computer and a TV (the wide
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
