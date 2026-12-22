import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useRef, useState } from 'react';
import { useServices } from '../../app/context';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import type { Card } from '../../shared/domain/card';
import { useFrames, type Frame } from '../../shared/home';
import { cx } from '../../shared/lib/cx';
import { GOOD } from './PosterInfo';

const ARROW =
  'grid size-9 place-items-center rounded-full bg-mauve-950/60 text-mauve-100 hover:bg-mauve-800 active:scale-[0.94] motion-safe:transition-transform';

/** A slide: the title's frame all over, and over it, at the lower left, its logo and facts. */
function Slide(props: {
  card: Card;
  frame: Frame | undefined;
  shown: boolean;
}) {
  const { backend } = useServices();
  const { card, frame } = props;
  const { item, rating } = card;
  // A logo that does not load gives way to the title in words.
  const [noLogo, setNoLogo] = useState(false);
  const logo = frame?.logo && !noLogo ? frame.logo : '';
  return (
    <div
      inert={!props.shown}
      className="relative h-full w-full flex-none snap-center overflow-hidden"
    >
      {frame?.backdrop && (
        <img
          alt=""
          aria-hidden="true"
          src={backend.imageUrl(frame.backdrop, 'w1280')}
          srcSet={`${backend.imageUrl(frame.backdrop, 'w780')} 780w, ${backend.imageUrl(frame.backdrop, 'w1280')} 1280w`}
          sizes="(max-width: 1023px) 100vw, 1100px"
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <span className="absolute inset-0 bg-linear-to-t from-mauve-950/95 to-mauve-950/0 to-65%" />
      <span className="absolute inset-0 bg-linear-to-r from-mauve-950/60 to-mauve-950/0 to-50%" />
      <WindowLink
        to={titleTo(item)}
        item={item}
        className="absolute inset-0 flex flex-col justify-end gap-2 rounded-2xl p-4 pb-11 text-left no-underline outline-none focus-visible:ring-2 focus-visible:ring-mauve-50 focus-visible:ring-inset lg:gap-2.5 lg:p-7 lg:pb-13"
      >
        <span className="text-[13px] font-semibold text-mauve-200">
          {item.status ? 'Из «Напотом»' : 'Из топ-250'}
        </span>
        {logo ? (
          <img
            alt={item.title}
            src={backend.imageUrl(logo, 'w500')}
            className="max-h-14 max-w-[70%] self-start object-contain object-left drop-shadow-lg lg:max-h-20 lg:max-w-[42%]"
            onError={() => setNoLogo(true)}
          />
        ) : (
          <span className="line-clamp-2 font-display text-2xl leading-[1.05] font-bold text-mauve-50 lg:text-4xl">
            {item.title}
          </span>
        )}
        <span className="flex min-w-0 items-center gap-2.5 text-sm text-mauve-100">
          {typeof rating === 'number' && (
            <span className="inline-flex flex-none items-center gap-1 font-bold tabular-nums">
              <Star
                aria-hidden="true"
                size="0.9em"
                strokeWidth={1}
                className={cx(
                  'fill-current',
                  rating < GOOD ? 'text-mauve-400' : 'text-accent',
                )}
              />
              {rating.toFixed(1)}
            </span>
          )}
          <span className="flex-none">{card.line}</span>
          <span className="truncate max-sm:hidden">{card.genreLine}</span>
        </span>
      </WindowLink>
    </div>
  );
}

/**
 * The carousel over the home page: titles at random, one at a time, each its frame with its
 * logo over it (`useFrames`; the title in words until TMDB answers) and a link to its
 * window. The slides are a row that scrolls by one: a finger swipes it, the arrows move it,
 * and it moves by itself when the bar of the title on show has filled. The bar stands still
 * under the pointer and with the focus inside, and does not run for those who asked for
 * less motion. A remote and Tab reach the title on show, not the arrows.
 */
export function Carousel(props: { cards: readonly Card[] }) {
  const count = props.cards.length;
  const frames = useFrames(props.cards.map((c) => c.item));
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const now = Math.min(at, count - 1);
  if (!count) return null;
  const go = (to: number) => {
    const el = row.current;
    if (!el) return;
    const next = (to + count) % count;
    const calm = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    el.scrollTo?.({
      left: next * el.clientWidth,
      behavior: calm ? 'auto' : 'smooth',
    });
    // Where nothing scrolls (a test's page), the slide still changes.
    if (!el.clientWidth) setAt(next);
  };
  return (
    <section
      aria-label="Наугад"
      className="relative mb-8 h-[230px] overflow-hidden rounded-2xl bg-mauve-900 lg:h-80"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        ref={row}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientWidth) setAt(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {props.cards.map((card, i) => (
          <Slide
            key={card.item.id}
            card={card}
            frame={frames.get(card.item.id)}
            shown={i === now}
          />
        ))}
      </div>
      {count > 1 && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-5 left-4 flex gap-1.5 lg:bottom-7 lg:left-7"
          >
            {props.cards.map((card, i) => (
              <span
                key={card.item.id}
                className={cx(
                  'h-[3px] w-7 overflow-hidden rounded-full',
                  i < now ? 'bg-mauve-50/70' : 'bg-mauve-50/25',
                )}
              >
                {i === now && (
                  <span
                    className="carousel-bar block h-full origin-left bg-mauve-50"
                    style={{ animationPlayState: held ? 'paused' : 'running' }}
                    onAnimationEnd={() => go(now + 1)}
                  />
                )}
              </span>
            ))}
          </span>
          <div className="absolute right-3 bottom-3 flex gap-2 lg:right-5 lg:bottom-5">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Предыдущий"
              className={ARROW}
              onClick={() => go(now - 1)}
            >
              <ChevronLeft aria-hidden="true" size={20} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Следующий"
              className={ARROW}
              onClick={() => go(now + 1)}
            >
              <ChevronRight aria-hidden="true" size={20} strokeWidth={2.2} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
