import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useServices } from '../../app/context';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { Poster } from '../../shared/ui/Poster';
import { GOOD } from './PosterInfo';

/** How long a title stays before the next one comes. */
const STAY = 6000;

const ARROW =
  'grid size-9 place-items-center rounded-full bg-mauve-950/60 text-mauve-100 hover:bg-mauve-800 active:scale-[0.94] motion-safe:transition-transform';

/**
 * The carousel over the home page: the titles added to «Напотом» last, one at a time, each
 * a link to its window. It turns by itself, and stands still under the pointer, with the
 * focus inside and for those who asked for less motion; the arrows and the dots turn it by
 * hand. A remote and Tab reach the title on show, not the arrows.
 */
export function Latest(props: { cards: readonly Card[] }) {
  const { backend } = useServices();
  const count = props.cards.length;
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const now = Math.min(at, count - 1);
  useEffect(() => {
    if (held || count < 2) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    // Counted anew from every turn: one made by hand stays its full time.
    const timer = setTimeout(() => setAt((now + 1) % count), STAY);
    return () => clearTimeout(timer);
  }, [held, count, now]);
  if (!count) return null;
  return (
    <section
      aria-label="Недавно добавленные"
      className="relative mb-8 h-44 overflow-hidden rounded-2xl bg-mauve-900 lg:h-60"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {props.cards.map((card, i) => {
        const { item, rating } = card;
        return (
          <div
            key={item.id}
            inert={i !== now}
            className={cx(
              'absolute inset-0 transition-opacity duration-500',
              i === now ? 'opacity-100' : 'opacity-0',
            )}
          >
            {item.poster && (
              <img
                alt=""
                aria-hidden="true"
                loading="lazy"
                src={backend.imageUrl(item.poster, 'w185')}
                className="absolute inset-0 size-full scale-125 object-cover opacity-60 blur-2xl"
              />
            )}
            <span className="absolute inset-0 bg-linear-to-r from-mauve-950/85 via-mauve-950/55 to-mauve-950/20" />
            <WindowLink
              to={titleTo(item)}
              item={item}
              className="absolute inset-0 flex items-center gap-4 rounded-2xl p-4 text-left no-underline outline-none focus-visible:ring-2 focus-visible:ring-mauve-50 focus-visible:ring-inset lg:gap-6 lg:p-5"
            >
              <Poster
                item={item}
                sizes="(max-width: 1023px) 96px, 134px"
                className="h-full flex-none shadow-lg shadow-black/40"
              />
              <span className="flex min-w-0 flex-col gap-1.5 pb-9 lg:gap-2 lg:pb-0">
                <span className="text-[13px] font-semibold text-mauve-300">
                  Недавно в «Напотом»
                </span>
                <span className="line-clamp-2 font-display text-xl leading-[1.1] font-bold text-mauve-50 lg:text-3xl">
                  {item.title}
                </span>
                <span className="flex min-w-0 items-center gap-2 text-sm text-mauve-200">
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
                  <span className="truncate">{card.line}</span>
                </span>
                <span className="truncate text-sm text-mauve-300">
                  {card.genreLine}
                </span>
              </span>
            </WindowLink>
          </div>
        );
      })}
      {count > 1 && (
        <div className="absolute right-3 bottom-3 flex items-center gap-2 lg:right-4 lg:bottom-4">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Предыдущий"
            className={ARROW}
            onClick={() => setAt((now - 1 + count) % count)}
          >
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={2.2} />
          </button>
          <span aria-hidden="true" className="flex gap-1.5">
            {props.cards.map((card, i) => (
              <span
                key={card.item.id}
                className={cx(
                  'size-1.5 rounded-full',
                  i === now ? 'bg-mauve-50' : 'bg-mauve-50/30',
                )}
              />
            ))}
          </span>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Следующий"
            className={ARROW}
            onClick={() => setAt((now + 1) % count)}
          >
            <ChevronRight aria-hidden="true" size={20} strokeWidth={2.2} />
          </button>
        </div>
      )}
    </section>
  );
}
