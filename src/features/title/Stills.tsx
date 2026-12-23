import { useNavigate, useRouter } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Clapperboard, Play, X } from 'lucide-react';
import {
  type CSSProperties,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useServices } from '../../app/context';
import type { ImageSize } from '../../backend/types';
import { back } from '../../app/overlay';
import type { CatalogSearch } from '../../shared/domain/place';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useColumns } from '../../shared/lib/useColumns';
import { useViewer } from '../../shared/title';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { sheetStack } from '../../shared/ui/layers';
import { NO_PICTURE, TmdbImage } from '../../shared/ui/TmdbImage';
import { ToastViewport } from '../../shared/ui/ToastViewport';
import { CardFrame, PICTURE } from '../catalog/CardFrame';

/** The most columns of `GRID`: the row before it is measured. */
const ROW = 5;

/** Sliding, unless the system asks for less motion. */
const slide = (): ScrollBehavior =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

const noPicture = <Clapperboard strokeWidth={2.2} className={NO_PICTURE} />;
/** A frame's shape, in the style attribute: one class less keeps the CSS in its budget. */
const WIDE = { aspectRatio: '16 / 9' };

/** The viewer over a title's window at frame `n` (from 1), or at the trailer (0). */
const viewerAt = (media: Media, id: number, n: number) => ({
  to:
    media === 'tv'
      ? ('/tv/$id/stills' as const)
      : ('/movie/$id/stills' as const),
  params: { id },
  search: (s: CatalogSearch) => ({ ...s, n }),
  state: true as const,
});

/**
 * «Трейлер» beside the score: the viewer of the frames, a step of history, at the trailer.
 */
export function TrailerButton(props: { media: Media; id: number }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => void navigate(viewerAt(props.media, props.id, 0))}
      className="inline-flex h-8 items-center gap-[5px] rounded-full border border-mauve-800 bg-mauve-900 px-3 text-sm font-bold text-mauve-50 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform"
    >
      <Play
        size={13}
        strokeWidth={2.2}
        aria-hidden="true"
        className="flex-none fill-current text-accent"
      />
      Трейлер
    </button>
  );
}

/**
 * The frames of a title at the bottom of its window: one row in the grid of cards, as many as
 * it has columns, the rest counted on its last frame. A frame opens them all over the window,
 * the whole screen, at that frame.
 */
export function Stills(props: {
  media: Media;
  id: number;
  stills: readonly string[];
}) {
  const { media, id, stills } = props;
  const { backend } = useServices();
  const navigate = useNavigate();
  const [columns, grid] = useColumns();
  const row = columns || ROW;
  if (!stills.length) return null;
  const of = stills.length;
  const open = (n: number) => void navigate(viewerAt(media, id, n));
  return (
    <section aria-label="Кадры" className="relative mt-8">
      <h3 className={HEAD}>Кадры</h3>
      <div ref={grid} className={GRID}>
        {stills.slice(0, row).map((path, i) => (
          <button
            key={path}
            type="button"
            aria-label={`Кадр ${i + 1} из ${of}`}
            onClick={() => open(i + 1)}
            className="group relative block outline-none"
          >
            {/* As a title card. */}
            <CardFrame className="block">
              <span
                style={WIDE}
                className="relative isolate grid place-items-center overflow-hidden rounded-xl bg-mauve-800 text-mauve-400"
              >
                <TmdbImage
                  src={backend.imageUrl(path, 'w300')}
                  srcSet={`${backend.imageUrl(path, 'w300')} 300w, ${backend.imageUrl(path, 'w780')} 780w`}
                  sizes={GRID_SIZES}
                  fallback={noPicture}
                  className={cx(
                    'absolute inset-0 size-full object-cover',
                    PICTURE,
                  )}
                />
                {/* «+15» over the last one: the frames that did not fit. */}
                {i === row - 1 && of > row && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 grid place-items-center bg-mauve-950/70 text-xl font-bold text-mauve-50"
                  >
                    +{of - row}
                  </span>
                )}
              </span>
            </CardFrame>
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
function Side(props: {
  label: string;
  next?: boolean;
  /** Over the trailer: a short zone at mid-height, the player's own controls stay free. */
  short?: boolean;
  onClick(): void;
}) {
  const Icon = props.next ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      style={
        props.short
          ? { width: 72, height: '30%', top: '35%' }
          : { width: '30%' }
      }
      className={cx(
        'group absolute flex items-center px-3',
        // A phone swipes the frames; the trailer's player takes the swipe, so its arrows stay.
        !props.short && 'max-[480px]:hidden',
        // inset-0 with a width stands at the left.
        props.next ? 'top-0 right-0 bottom-0' : 'inset-0',
        props.short && 'bottom-auto',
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

/** YouTube's player without its cookies; it starts at once and stops when it is taken away. */
const playerUrl = (key: string) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0&playsinline=1&hl=ru`;

/** What the viewer calls its pictures, and how it draws them. */
export interface ViewerKind {
  /** The dialog: «Кадры». */
  all: string;
  /** The strip: «Все кадры». */
  strip: string;
  /** One of them: «Кадр». */
  one: string;
  prev: string;
  next: string;
  /** The classes of a picture of the strip: its height, and its width while not open. */
  thumb: { height: string; closed: string; open: CSSProperties };
  /** The big picture's sources and the strip's. */
  big(url: (size: ImageSize) => string): {
    src: string;
    srcSet: string;
    sizes: string;
  };
  small: ImageSize;
}

const FRAMES: ViewerKind = {
  all: 'Кадры',
  strip: 'Все кадры',
  one: 'Кадр',
  prev: 'Предыдущий кадр',
  next: 'Следующий кадр',
  thumb: { height: 'h-11', closed: 'w-10', open: WIDE },
  big: (url) => ({
    src: url('w1280'),
    srcSet: `${url('w780')} 780w, ${url('w1280')} 1280w`,
    sizes: '100vw',
  }),
  small: 'w300',
};

/** A title's frames, with its trailer before them, over its window. */
export function StillViewer(props: { media: Media; id: number; n: number }) {
  const { stills, trailer } = useViewer(props.media, props.id);
  return (
    <Viewer kind={FRAMES} pictures={stills} trailer={trailer} n={props.n} />
  );
}

/**
 * Pictures over a window, the whole screen, from picture `n` (from 1): a step of
 * history, so Esc, «Закрыть», the browser's and the remote's «Назад» close it. ← and → (keys,
 * and 30 % of the screen at each side) go between them; a phone swipes them. With a trailer,
 * it comes before the first one (`n` 0): YouTube's player, there only while the trailer is
 * the open one. A title's frames, a person's photos.
 */
export function Viewer(props: {
  kind: ViewerKind;
  pictures: readonly string[];
  trailer?: string;
  n: number;
}) {
  const { backend } = useServices();
  const router = useRouter();
  const { kind, pictures: stills } = props;
  const trailer = props.trailer ?? '';
  /** The slides before the frames: the trailer, when there is one. */
  const lead = trailer ? 1 : 0;
  const of = stills.length + lead;
  const key = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  // Counted in frames, so the trailer coming with TMDB's answer moves nothing: -1 is it.
  const [wantFrame, setWantFrame] = useState(props.n - 1);
  const want = wantFrame + lead;
  const setWant = (slide: number) => setWantFrame(slide - lead);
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
      aria-label={kind.all}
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
            {trailer && (
              // Under the top row: the player's own title and buttons stay free.
              <div className="grid size-full flex-none place-items-center pt-16 text-mauve-400">
                {at === 0 ? (
                  <iframe
                    title="Трейлер"
                    src={playerUrl(trailer)}
                    allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="size-full border-0"
                  />
                ) : (
                  <Play strokeWidth={2.2} className={NO_PICTURE} />
                )}
              </div>
            )}
            {stills.map((path) => (
              <div
                key={path}
                className="grid size-full flex-none grid-rows-[minmax(0,1fr)] place-items-center text-mauve-400"
              >
                <TmdbImage
                  {...kind.big((size) => backend.imageUrl(path, size))}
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
                {at < lead ? 'Трейлер' : `${at - lead + 1} / ${stills.length}`}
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
          {at > 0 && <Side label={kind.prev} onClick={() => go(at - 1)} />}
          {at < of - 1 && (
            <Side
              label={kind.next}
              next
              short={at < lead}
              onClick={() => go(at + 1)}
            />
          )}
        </div>
        {/* A flex child with auto margins: in the middle while the strip fits, from its start
            when it scrolls. */}
        <div
          ref={stripRef}
          role="group"
          aria-label={kind.strip}
          className="relative flex flex-none overflow-x-auto px-4 py-2.5 [scrollbar-width:none]"
        >
          <div className="mx-auto flex gap-1">
            {trailer && (
              <button
                type="button"
                aria-label="Трейлер"
                aria-current={at === 0 || undefined}
                tabIndex={at === 0 ? 0 : -1}
                onClick={() => go(0)}
                style={WIDE}
                className={cx(
                  'grid h-11 flex-none place-items-center rounded-md bg-mauve-800 text-mauve-50 active:scale-[0.97] motion-safe:transition-transform',
                  at !== 0 && 'opacity-60 hover:opacity-100',
                )}
              >
                <Play
                  size={16}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className="fill-current"
                />
              </button>
            )}
            {stills
              .map((path, n) => [path, n + lead] as const)
              .map(([path, i]) => (
                <button
                  key={path}
                  type="button"
                  aria-label={`${kind.one} ${i - lead + 1} из ${stills.length}`}
                  aria-current={i === at || undefined}
                  // Only the open one is in the Tab order: the arrows go along the strip.
                  tabIndex={i === at ? 0 : -1}
                  onClick={() => go(i)}
                  // As in Telegram: the open one whole and bright, the others narrow and dim until
                  // the pointer comes; pressed, one gives.
                  style={i === at ? kind.thumb.open : undefined}
                  className={cx(
                    'group relative grid flex-none place-items-center overflow-hidden rounded-md text-mauve-400 active:scale-[0.97] motion-safe:transition-transform',
                    kind.thumb.height,
                    i !== at && kind.thumb.closed,
                  )}
                >
                  <TmdbImage
                    src={backend.imageUrl(path, kind.small)}
                    srcSet={`${backend.imageUrl(path, kind.small)} 300w`}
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
