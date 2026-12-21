import { useNavigate, useRouter } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Clapperboard, X } from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useServices } from '../../app/context';
import { back } from '../../app/overlay';
import type { CatalogSearch } from '../../shared/domain/place';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useTitleWindow } from '../../shared/tmdb/windowQueries';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { sheetStack } from '../../shared/ui/layers';
import { NO_PICTURE, TmdbImage } from '../../shared/ui/TmdbImage';
import { ToastViewport } from '../../shared/ui/ToastViewport';

/**
 * A row of frames in the grid of cards: as many as it has columns (`GRID`, by the page's
 * width). A frame past the second shows from the width with a column for it; the last one
 * shown counts the frames that did not fit.
 */
const ROW = 5;
const SHOWN = [
  '',
  '',
  '@max-[444px]:hidden',
  '@max-[608px]:hidden',
  '@max-[904px]:hidden',
];
const LAST = [
  '',
  'grid @min-[444px]:hidden',
  'hidden @min-[444px]:grid @min-[608px]:hidden',
  'hidden @min-[608px]:grid @min-[904px]:hidden',
  'hidden @min-[904px]:grid',
];

/** Sliding, unless the system asks for less motion. */
const slide = (): ScrollBehavior =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

const noPicture = <Clapperboard strokeWidth={2.2} className={NO_PICTURE} />;
/** A frame's shape, in the style attribute: one class less keeps the CSS in its budget. */
const WIDE = { aspectRatio: '16 / 9' };

/** «+15» over the last frame of the row: the frames that did not fit. */
function More(props: { n: number; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'absolute inset-0 place-items-center bg-mauve-950/70 text-xl font-bold text-mauve-50',
        props.className,
      )}
    >
      +{props.n}
    </span>
  );
}

/**
 * The frames of a title at the bottom of its window: one row, the rest counted on its last
 * frame. A frame opens them all over the window, the whole screen, at that frame.
 */
export function Stills(props: { media: Media; id: number; stills: string[] }) {
  const { media, id, stills } = props;
  const { backend } = useServices();
  const navigate = useNavigate();
  if (!stills.length) return null;
  const of = stills.length;
  const open = (n: number) =>
    void navigate({
      to: media === 'tv' ? '/tv/$id/stills' : '/movie/$id/stills',
      params: { id },
      search: (s: CatalogSearch) => ({ ...s, n }),
      state: true,
    });
  return (
    <section aria-label="Кадры" className="relative mt-8">
      <h3 className={HEAD}>Кадры</h3>
      <div className={GRID}>
        {stills.slice(0, ROW).map((path, i) => (
          <button
            key={path}
            type="button"
            aria-label={`Кадр ${i + 1} из ${of}`}
            onClick={() => open(i + 1)}
            className={cx('group relative block outline-none', SHOWN[i])}
          >
            {/* As a title card: under the pointer the frame lifts in a ring and the picture
                grows inside it; pressed, it gives a little; from a remote, the ring is the accent. */}
            <span className="relative block rounded-xl transition-[translate,scale] duration-[175ms] ease-in-out group-hover:-translate-y-[2.5px] group-active:scale-[0.99]">
              <span
                style={WIDE}
                className="relative isolate grid place-items-center overflow-hidden rounded-xl bg-mauve-800 text-mauve-400"
              >
                <TmdbImage
                  src={backend.imageUrl(path, 'w300')}
                  srcSet={`${backend.imageUrl(path, 'w300')} 300w, ${backend.imageUrl(path, 'w780')} 780w`}
                  sizes={GRID_SIZES}
                  fallback={noPicture}
                  className="absolute inset-0 size-full object-cover transition-[scale] duration-[175ms] ease-in-out group-hover:scale-105"
                />
                {i > 0 && of > i + 1 && (
                  <More n={of - i - 1} className={LAST[i] ?? ''} />
                )}
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-xl opacity-0 ring-[2.5px] ring-mauve-600 transition-opacity duration-[175ms] ease-in-out group-hover:opacity-100 group-focus-visible:opacity-100 group-focus-visible:ring-accent/80"
              />
              {/* A hairline inside the edge keeps a dark frame apart from the page. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-mauve-50/8 ring-inset"
              />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * 30 % of the screen at its side: a click there is the frame before or after. A phone swipes
 * instead: a touch on a side would not move the frames. The width is a style of its own, as the
 * shade and the dark halo of the arrow: the stylesheet has no room left for them.
 */
function Side(props: { next?: boolean; onClick(): void }) {
  const Icon = props.next ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      aria-label={props.next ? 'Следующий кадр' : 'Предыдущий кадр'}
      onClick={props.onClick}
      style={{ width: '30%' }}
      className={cx(
        'group absolute flex items-center px-3 max-[480px]:hidden',
        // inset-0 with a width stands at the left.
        props.next ? 'top-0 right-0 bottom-0' : 'inset-0',
      )}
    >
      {/* Under the pointer the side darkens and its arrow, half seen till then, comes whole and
          grows; pressed, the arrow gives: a click there turns the frame. */}
      <span
        aria-hidden="true"
        style={{
          backgroundImage: `linear-gradient(to ${props.next ? 'left' : 'right'}, color-mix(in srgb, var(--color-mauve-950) 70%, transparent), transparent)`,
        }}
        className="absolute inset-0 opacity-0 transition-[opacity,translate] duration-[175ms] ease-in-out group-hover:opacity-100"
      />
      {/* A bare arrow; a soft dark halo keeps it seen on a light frame. */}
      <span
        aria-hidden="true"
        style={{ filter: 'drop-shadow(0 1px 3px rgb(0 0 0 / 0.6))' }}
        className={cx(
          'relative text-mauve-50 opacity-60 transition-opacity duration-[175ms] ease-in-out group-hover:opacity-100',
          props.next && 'ml-auto',
        )}
      >
        <Icon
          size={32}
          strokeWidth={2.2}
          className="group-hover:scale-105 group-active:scale-95 motion-safe:transition-transform"
        />
      </span>
    </button>
  );
}

/**
 * A title's frames over its window, the whole screen, from frame `n` (from 1): a step of
 * history, so Esc, «Закрыть», the browser's and the remote's «Назад» close it. ← and → (keys,
 * and 30 % of the screen at each side) go between frames; a phone swipes them.
 */
export function StillViewer(props: { media: Media; id: number; n: number }) {
  const { backend } = useServices();
  const router = useRouter();
  const stills = useTitleWindow(props.media, props.id).data?.stills ?? [];
  const of = stills.length;
  const key = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const [want, setWant] = useState(props.n - 1);
  const at = Math.max(0, Math.min(want, of - 1));

  // Open before the frame is scrolled to: a closed dialog has no width.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // The window's Esc waits while a dialog is over it.
    sheetStack.set((stack) => [...stack, key]);
    return () => {
      sheetStack.set((stack) => stack.filter((x) => x !== key));
      if (dialog.open) dialog.close();
    };
  }, [key]);

  /** To frame n, at once or sliding. */
  const scrollTo = (n: number, behavior: ScrollBehavior) => {
    const track = trackRef.current;
    track?.scrollTo({ left: n * track.clientWidth, behavior });
  };

  // The first frame at once, as soon as the frames are there.
  const place = useEffectEvent(() => scrollTo(at, 'instant'));
  useLayoutEffect(() => {
    if (of) place();
  }, [of]);

  // The strip keeps the open frame in its middle: at once on opening, then sliding.
  const stripMoved = useRef(false);
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.querySelector<HTMLElement>('[aria-current]');
    if (!strip || !thumb) return;
    const left =
      thumb.offsetLeft + thumb.offsetWidth / 2 - strip.clientWidth / 2;
    strip.scrollTo({
      left,
      behavior: stripMoved.current ? slide() : 'instant',
    });
    stripMoved.current = true;
  }, [at, of]);

  // The frame a slide is going to: the frames it passes on the way do not count.
  const goingTo = useRef<number | null>(null);
  const go = (n: number) => {
    if (n < 0 || n >= of) return;
    setWant(n);
    goingTo.current = n;
    scrollTo(n, slide());
  };

  // The remote's arrows too: they turn the frame, not the focus.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(at + (e.key === 'ArrowLeft' ? -1 : 1));
  });
  useEffect(() => {
    const keys = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Кадры"
      className="sheet bg-mauve-950"
      onCancel={(e) => {
        e.preventDefault();
        back(router);
      }}
    >
      {/* The frame over the strip of all of them, as in Telegram; the strip above the bar of
          a phone with no home button. */}
      <div className="flex size-full flex-col pb-[env(safe-area-inset-bottom)]">
        {/* Hidden overflow lets the frame give the strip its room. */}
        <div className="relative flex-1 overflow-hidden">
          <div
            ref={trackRef}
            // The frame a swipe or a slide has come to rest on.
            onScroll={(e) => {
              const { scrollLeft, clientWidth } = e.currentTarget;
              const n = scrollLeft / clientWidth;
              const rest = Math.round(n);
              if (Math.abs(n - rest) > 0.02) return;
              if (goingTo.current !== null && goingTo.current !== rest) return;
              goingTo.current = null;
              setWant(rest);
            }}
            className="flex size-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] *:snap-start"
          >
            {stills.map((path) => (
              <div
                key={path}
                className="grid size-full flex-none place-items-center text-mauve-400"
              >
                <TmdbImage
                  src={backend.imageUrl(path, 'w1280')}
                  srcSet={`${backend.imageUrl(path, 'w780')} 780w, ${backend.imageUrl(path, 'w1280')} 1280w`}
                  sizes="100vw"
                  fallback={noPicture}
                  className="size-full object-contain"
                />
              </div>
            ))}
          </div>
          {/* The top row lies under the sides, «Закрыть» over them. */}
          <div className="absolute inset-x-0 top-0 flex items-center px-4 pt-3">
            {of > 0 && (
              <span className="rounded-full bg-mauve-950/70 px-3 py-1 text-sm font-bold text-mauve-100 tabular-nums">
                {at + 1} / {of}
              </span>
            )}
            <button
              type="button"
              aria-label="Закрыть"
              onClick={() => back(router)}
              className="relative z-[3] ml-auto grid size-10 place-items-center rounded-[10px] border border-mauve-800 bg-mauve-950/85 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform"
            >
              <X size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
          {at > 0 && <Side onClick={() => go(at - 1)} />}
          {at < of - 1 && <Side next onClick={() => go(at + 1)} />}
        </div>
        {/* A flex child with auto margins: in the middle while the strip fits, from its start
            when it scrolls. */}
        <div
          ref={stripRef}
          role="group"
          aria-label="Все кадры"
          className="relative flex flex-none overflow-x-auto px-4 py-2.5 [scrollbar-width:none]"
        >
          <div className="mx-auto flex gap-1">
            {stills.map((path, i) => (
              <button
                key={path}
                type="button"
                aria-label={`Кадр ${i + 1} из ${of}`}
                aria-current={i === at || undefined}
                // Only the open one is in the Tab order: the arrows go along the strip.
                tabIndex={i === at ? 0 : -1}
                onClick={() => go(i)}
                // As in Telegram: the open one whole and bright, the others narrow and dim until
                // the pointer comes; pressed, one gives.
                style={i === at ? WIDE : undefined}
                className={cx(
                  'group relative grid h-11 flex-none place-items-center overflow-hidden rounded-md text-mauve-400 active:scale-[0.97] motion-safe:transition-transform',
                  i !== at && 'w-10',
                )}
              >
                <TmdbImage
                  src={backend.imageUrl(path, 'w300')}
                  srcSet={`${backend.imageUrl(path, 'w300')} 300w`}
                  sizes="78px"
                  fallback={noPicture}
                  className={cx(
                    'absolute inset-0 size-full object-cover transition-opacity duration-[175ms] ease-in-out',
                    i !== at && 'opacity-60 group-hover:opacity-100',
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* The top layer: a toast shows here while the frames are open. */}
      <ToastViewport sheetId={key} />
    </dialog>
  );
}
