import { titlePath, useSheetNav } from '../../app/nav';
import type { Item } from '../../shared/domain/types';
import { Medal } from '../../shared/ui/Medal';
import { Poster } from '../../shared/ui/Poster';
import type { AwardEntry } from '../../shared/wikidata/map';

const NAMES = { oscar: '«Оскар»', emmy: '«Эмми»' } as const;

/**
 * An Oscar or an Emmy of a person: the work's poster (from the person's own credits, or its
 * title in its place), the award and the year, the category in up to two lines, the work in
 * quotes. A button to the work when Wikidata knows its TMDB number; else plain text.
 */
export function AwardCard(props: {
  award: AwardEntry;
  known: Record<string, Item>;
}) {
  const { award } = props;
  const nav = useSheetNav();
  const work = award.work;
  const key = work?.media && work.tmdb ? `${work.media}:${work.tmdb}` : '';
  const item = key ? props.known[key] : undefined;
  const body = (
    <>
      <span className="flex min-w-0 flex-col gap-1 pt-0.5">
        <span
          className={`flex items-center gap-1.5 text-[13px] font-bold whitespace-nowrap ${award.won ? 'text-mauve-50' : 'text-mauve-300'}`}
        >
          <Medal className="size-3.5" outline={!award.won} />
          {award.won
            ? NAMES[award.award]
            : `номинация на ${NAMES[award.award]}`}{' '}
          <span className="font-semibold text-mauve-400">{award.year}</span>
        </span>{' '}
        <span className="line-clamp-2 text-sm leading-[1.3] font-bold text-mauve-100">
          {award.category}
        </span>{' '}
        {work && (
          <span className="truncate text-[13px] text-mauve-400">
            «{work.title}»
          </span>
        )}
      </span>
      {/* First on screen, last for a screen reader and in the text. */}
      <Poster
        item={item ?? { poster: '', title: work?.title ?? '' }}
        sizes="56px"
        className="-order-1 w-14 flex-none self-start rounded-lg! text-[10px] leading-tight"
      />
    </>
  );
  const box =
    'flex w-[270px] flex-none gap-3 rounded-[14px] border border-mauve-800 bg-mauve-900 p-2.5 text-left lg:w-[290px]';
  return (
    <li className="flex flex-none">
      {work?.media && work.tmdb ? (
        <button
          type="button"
          className={`${box} active:scale-[0.98] motion-safe:transition-transform`}
          onClick={() =>
            nav.open(titlePath({ media: work.media!, tmdb: work.tmdb! }), item)
          }
        >
          {body}
        </button>
      ) : (
        <div className={box}>{body}</div>
      )}
    </li>
  );
}
