import { Eye } from 'lucide-react';
import { useRef } from 'react';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import { useEmmy } from '../../shared/cards';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useSeen } from '../../shared/lib/useSeen';
import { Poster } from '../../shared/ui/Poster';
import { CardFrame, PICTURE } from './CardFrame';
import { CardCorner } from './CardCorner';
import { PosterInfo } from './PosterInfo';

/** A line under the title: as tall when empty, so the cards of a row are as tall. */
const LINE = 'min-h-[1lh] truncate text-[13px] leading-tight text-mauve-400';

/** Over the poster of the title open now, its plates too: a dark veil and «Вы здесь» in the middle. */
function Here() {
  return (
    <span className="absolute inset-0 z-[3] grid place-items-center rounded-xl bg-mauve-950/70">
      <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-mauve-700 bg-mauve-900 px-3 text-sm font-bold whitespace-nowrap text-mauve-100 max-[480px]:h-7 max-[480px]:gap-1 max-[480px]:px-2 max-[480px]:text-xs">
        <Eye
          size={16}
          strokeWidth={2.2}
          aria-hidden="true"
          className="flex-none max-[480px]:size-3.5"
        />
        Вы здесь
      </span>
    </span>
  );
}

/**
 * A poster card, a link to the title's window, which loads ahead on hover, touch or focus.
 * It draws the card `useCards` made, all of it without a pointer (a TV, a phone): the title;
 * under it the years and a film's length or a series' seasons («2 сез., 18 сер.»), then
 * the genres; on the poster the score and the award, the top place, and where the list shows
 * lists the corner with the title's list or «Напотом» (`CardCorner`, beside the link). Its
 * one request: a series' Emmys, once the card is in sight (`useEmmy`).
 */
export function TitleCard(props: {
  card: Card;
  sizes: string;
  /** The title of the window open now: dimmed, opens nothing. */
  current?: boolean;
  /** Opens in place of the window open now, on its step of history. */
  replace?: boolean;
  /**
   * A title already seen (in a list other than «Напотом») is dimmed: a top, a filmography
   * and «Похожее» are read for what is still to watch. The pointer or the focus lights it.
   */
  dimSeen?: boolean;
  /** Called as the card opens its title: the search remembers what was opened. */
  onOpen?(item: Item): void;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const seen = useSeen(ref);
  const card = useEmmy(props.card, seen);
  const { item, status } = card;
  const dimmed =
    props.dimSeen && !props.current && status != null && status !== 'later';
  return (
    // The pointer over the corner keeps the card under it: both are in the `group`. The open
    // title: no hover.
    <div
      className={cx('group relative', props.current && 'pointer-events-none')}
    >
      <WindowLink
        to={titleTo(item)}
        item={item}
        ref={ref}
        current={props.current}
        replace={props.replace}
        className={cx(
          'group relative flex flex-col gap-1.5 text-left outline-none',
          // The open title: the title and the lines under it dimmed (the poster's frame is
          // the last child and carries «Вы здесь»).
          props.current && '*:not-last:opacity-60',
          // The corner, beside the link, keeps its light: it names the list.
          dimmed &&
            'opacity-50 group-hover:opacity-100 focus-visible:opacity-100 motion-safe:transition-opacity',
        )}
        onOpen={() => props.onOpen?.(item)}
      >
        {status && <span className="sr-only">{statusInfo(status).name}</span>}{' '}
        <span className="truncate text-sm leading-tight font-bold">
          {item.title}
        </span>{' '}
        <span className={cx('-mt-0.5', LINE)}>{card.line}</span>{' '}
        <span className={cx('-mt-1', LINE)}>{card.genreLine}</span>{' '}
        {/* First on screen, last for a screen reader: the title is heard before the score. */}
        <CardFrame className="-order-1">
          <Poster
            item={item}
            sizes={props.sizes}
            className="isolate w-full"
            imgClassName={cx(
              PICTURE,
              // Grey too, the picture alone (a filter over the whole card slows a long
              // list under the remote); the colour comes back with the light, as softly.
              dimmed &&
                'grayscale group-hover:grayscale-0 group-focus-visible:grayscale-0 motion-safe:transition-[filter]',
            )}
          />
          <PosterInfo card={card} />
          {props.current && <Here />}
        </CardFrame>
      </WindowLink>
      {!props.current && <CardCorner card={card} />}
    </div>
  );
}
