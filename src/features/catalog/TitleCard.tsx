import { Eye } from 'lucide-react';
import { itemOf } from '../../shared/domain/catalog';
import { useRef } from 'react';
import { useCatalog } from '../../app/context';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import { statusInfo } from '../../shared/domain/labels';
import { cardLine } from '../../shared/domain/titleMeta';
import type { Item } from '../../shared/domain/types';
import { useSeen } from '../../shared/lib/useSeen';
import { Poster } from '../../shared/ui/Poster';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { CardFrame, PICTURE } from './CardFrame';
import { PosterInfo } from './PosterInfo';
import { useCard } from '../../shared/card';
import { cx } from '../../shared/lib/cx';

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
 * The title takes one line; under it the years and the genres, «1999, боевик, фантастика»
 * (cut short where the card is narrow); the IMDb score on the poster. The country is in
 * the window: a card asks nobody for it.
 */
export function TitleCard(props: {
  item: Item;
  sizes: string;
  showStatus?: boolean;
  /** The title of the window open now: dimmed, opens nothing. */
  current?: boolean;
  /** Opens in place of the window open now, on its step of history. */
  replace?: boolean;
  /** Called as the card opens its title: the search remembers what was opened. */
  onOpen?(item: Item): void;
  /** Its place in the top it stands in, in place of its type's: «Всё» numbers its own. */
  place?: number;
}) {
  const { item } = props;
  const { catalog } = useCatalog();
  const status = props.showStatus
    ? itemOf(catalog, item.id)?.status
    : undefined;
  const ref = useRef<HTMLAnchorElement>(null);
  const seen = useSeen(ref);
  const info = useCard(item, seen);
  const meta = cardLine(item.year, info.ended, info.genres);
  return (
    <WindowLink
      to={titleTo(item)}
      item={item}
      ref={ref}
      current={props.current}
      replace={props.replace}
      className={cx(
        'group relative flex flex-col gap-1.5 p-0 text-left outline-none',
        // The open title: no hover; the title and the line under it dimmed (the poster's
        // frame is the last child and carries «Вы здесь»).
        props.current && 'pointer-events-none *:not-last:opacity-60',
      )}
      onOpen={() => props.onOpen?.(item)}
    >
      {status && <span className="sr-only">{statusInfo(status).name}</span>}{' '}
      <span className="truncate text-sm leading-tight font-bold">
        {item.title}
      </span>{' '}
      <span className="-mt-0.5 min-h-[1lh] truncate text-[13px] leading-tight text-mauve-400">
        {meta}
      </span>{' '}
      {/* First on screen, last for a screen reader: the title is heard before the score. */}
      <CardFrame className="-order-1">
        <Poster
          item={item}
          sizes={props.sizes}
          className="isolate w-full"
          imgClassName={PICTURE}
        />
        {/* A hairline inside the edge keeps a dark poster apart from the page. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-mauve-50/8 ring-inset"
        />
        {status && <StatusBadge status={status} />}
        <PosterInfo info={props.place ? { ...info, top: props.place } : info} />
        {props.current && <Here />}
      </CardFrame>
    </WindowLink>
  );
}
