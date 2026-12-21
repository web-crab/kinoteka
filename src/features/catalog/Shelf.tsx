import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Shelf } from '../../shared/domain/shelves';
import { cx } from '../../shared/lib/cx';
import { PlaceLink } from './PlaceLink';
import { TitleCard } from './TitleCard';

/**
 * A card of a row, by the width of the page (`PAGE`, a container): two and a half on a
 * phone, six and the edge of a seventh on a computer. The edge says the row goes on.
 */
const CARD =
  'w-[38%] flex-none @min-[444px]:w-[28%] @min-[608px]:w-[22%] @min-[904px]:w-[14.4%]';

/** `sizes` of a row's poster, for browsers that cannot measure the card (`auto`). */
const SIZES =
  'auto, (max-width: 475px) 38vw, (max-width: 639px) 28vw, (max-width: 1023px) 22vw, 12vw';

const ARROW =
  'absolute top-[calc(50%-2.5rem)] z-[2] hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-mauve-700 bg-mauve-900/95 text-mauve-100 opacity-0 shadow-lg shadow-black/40 transition-opacity group-hover/shelf:opacity-100 hover:bg-mauve-800 lg:grid';

/**
 * A shelf of the home page: its name, how many titles fit it and, where the catalog has
 * the same list, a link there; under it a row of cards that scrolls sideways. A remote
 * walks the cards, the row follows the focus; a mouse has arrows over the row (no wheel
 * goes sideways), which Tab and the remote pass by.
 */
export function ShelfRow(props: { shelf: Shelf }) {
  const { shelf } = props;
  const row = useRef<HTMLDivElement>(null);
  // Where the row can still go; read when the pointer comes and as it scrolls.
  const [more, setMore] = useState({ back: false, on: false });
  const measure = () => {
    const el = row.current;
    if (!el) return;
    const back = el.scrollLeft > 4;
    const on = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setMore((m) => (m.back === back && m.on === on ? m : { back, on }));
  };
  const move = (by: number) => {
    const el = row.current;
    el?.scrollBy({ left: by * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  const name = (
    <>
      {shelf.tag ? (
        <span className="truncate rounded-full bg-mauve-800 px-2.5 py-0.5 text-[15px]">
          {shelf.tag}
        </span>
      ) : (
        <span className="truncate">{shelf.name}</span>
      )}{' '}
      <span className="text-accent">{shelf.count}</span>
    </>
  );
  const head = 'inline-flex max-w-full items-center gap-1.5 align-top';
  return (
    <section
      aria-label={shelf.name}
      className="group/shelf"
      onPointerEnter={measure}
    >
      <h3 className="m-0 mb-3 text-lg leading-tight font-bold text-mauve-100">
        {shelf.to ? (
          <PlaceLink
            to={shelf.to}
            className={cx(
              head,
              'group rounded-md no-underline hover:text-mauve-50',
            )}
          >
            {name}
            <ChevronRight
              aria-hidden="true"
              size={18}
              strokeWidth={2.2}
              className="flex-none text-mauve-500 group-hover:text-mauve-200"
            />
          </PlaceLink>
        ) : (
          <span className={head}>{name}</span>
        )}
      </h3>
      <div className="relative">
        <div
          ref={row}
          onScroll={measure}
          // The padding and the margin against it: room for a card's focus ring, which a
          // scrolling box would cut; at the sides the row runs under the page's edges.
          className="-mx-4 -my-1.5 flex scroll-px-4 gap-2.5 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-width:none] lg:-mx-6 lg:scroll-px-6 lg:px-6 @min-[444px]:gap-3 @min-[608px]:gap-4 [&::-webkit-scrollbar]:hidden"
        >
          {shelf.cards.map((card) => (
            <div key={card.item.id} className={CARD}>
              <TitleCard card={card} sizes={SIZES} />
            </div>
          ))}
        </div>
        {more.back && (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className={cx(ARROW, 'left-0 -translate-x-1/3')}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={20} strokeWidth={2.2} />
          </button>
        )}
        {more.on && (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className={cx(ARROW, 'right-0 translate-x-1/3')}
            onClick={() => move(1)}
          >
            <ChevronRight size={20} strokeWidth={2.2} />
          </button>
        )}
      </div>
    </section>
  );
}
