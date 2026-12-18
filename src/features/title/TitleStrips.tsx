import type { ReactNode } from 'react';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useCollection } from '../../shared/tmdb/queries';
import { TitleCard } from '../catalog/TitleCard';

const CARD =
  '*:w-24 *:flex-none lg:max-[1899px]:*:w-[72px] min-[1900px]:*:w-[110px]';

function Strip(props: {
  title: string;
  count: number;
  fade?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={props.title}
      className={cx('min-w-0', props.className)}
    >
      <h3 className="m-0 mb-2 flex items-center gap-2 text-[13px] leading-5 font-bold text-mauve-400">
        {props.title} <span className="text-mauve-500">{props.count}</span>
      </h3>
      <div
        className={cx(
          '-mr-4 flex gap-2.5 overflow-x-auto pb-1.5 lg:mr-0 lg:gap-3',
          CARD,
          props.fade &&
            '[mask-image:linear-gradient(to_right,#000_calc(100%-56px),transparent)]',
        )}
      >
        {props.children}
      </div>
    </section>
  );
}

/**
 * Under the cast: the films of the collection (the open one marked «сейчас») and similar
 * titles without the collection's, in one row on a computer.
 */
export function TitleStrips(props: {
  id: string;
  collection: { id: number; name: string } | null;
  similar: readonly Item[];
}) {
  const coll = useCollection(props.collection?.id ?? null);
  const parts = coll.data ?? [];
  const inColl = new Set(parts.map((p) => p.id));
  const similar = props.similar.filter((x) => !inColl.has(x.id));
  if (!parts.length && !similar.length) return null;
  const sizes = '(min-width: 1900px) 110px, (min-width: 1024px) 72px, 96px';
  return (
    <div className="mt-6 flex flex-col gap-6 lg:mt-[18px] lg:flex-row lg:gap-7">
      {parts.length > 0 && props.collection && (
        <Strip
          title={`Коллекция «${props.collection.name}»`}
          count={parts.length}
          className="lg:max-w-[50%] lg:flex-none"
        >
          {parts.map((item) => (
            <TitleCard
              key={item.id}
              item={item}
              sizes={sizes}
              mini
              showStatus
              current={item.id === props.id}
              sub={item.id === props.id ? 'сейчас' : undefined}
            />
          ))}
        </Strip>
      )}
      {similar.length > 0 && (
        <Strip
          title="Похожее"
          count={similar.length}
          fade
          className="lg:flex-1"
        >
          {similar.map((item) => (
            <TitleCard
              key={item.id}
              item={item}
              sizes={sizes}
              mini
              showStatus
            />
          ))}
        </Strip>
      )}
    </div>
  );
}
