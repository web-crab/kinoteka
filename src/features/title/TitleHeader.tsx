import type { ReactNode } from 'react';
import type { Item } from '../../shared/domain/types';
import { Poster } from '../../shared/ui/Poster';
import { Rating } from '../../shared/ui/Rating';

/** Poster, title, original title · year · details, the kind select with the TMDB score, the overview. */
export function TitleHeader(props: {
  item: Item;
  extra: string;
  rating: number | null;
  overview: string;
  kindSelect: ReactNode;
}) {
  const { item } = props;
  const meta = [
    item.orig && item.orig !== item.title ? item.orig : '',
    item.year,
    props.extra,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="flex gap-4">
      <Poster
        item={item}
        sizes="110px"
        className="w-[110px] flex-none self-start"
      />
      <div>
        <h2
          id="sheet-title"
          className="m-0 mb-1.5 font-display text-xl leading-[1.15] font-bold"
        >
          {item.title}
        </h2>
        {meta && (
          <div className="text-[13px] leading-tight text-mauve-400">{meta}</div>
        )}
        <div className="flex items-center gap-3">
          {props.kindSelect}
          {props.rating !== null && (
            <>
              {' '}
              <Rating value={props.rating} className="mt-2 text-sm" />
            </>
          )}
        </div>
        {props.overview && (
          <p className="m-0 mt-3 line-clamp-5 text-sm text-mauve-400">
            {props.overview}
          </p>
        )}
      </div>
    </div>
  );
}
