import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import { categoryText } from '../../shared/domain/titleMeta';
import type { Item } from '../../shared/domain/types';
import { Statuette } from '../../shared/ui/Statuette';
import { Poster } from '../../shared/ui/Poster';
import type { AwardEntry } from '../../shared/wikidata/map';

const NAMES = { oscar: '«Оскар»', emmy: '«Эмми»' } as const;

/**
 * An Oscar or an Emmy of a person: the work's poster (from the person's own credits, or a
 * clapperboard in its place), the award and the year, the category in up to two lines; the work's
 * title for a screen reader alone. A link to the work when Wikidata knows its TMDB number;
 * else plain text. On a computer the card is as tall as the strip: the poster grows with it,
 * the category takes up to four lines.
 */
export function AwardCard(props: {
  award: AwardEntry;
  known: Record<string, Item>;
}) {
  const { award } = props;
  const work = award.work;
  const key = work?.media && work.tmdb ? `${work.media}:${work.tmdb}` : '';
  const item = key ? props.known[key] : undefined;
  const body = (
    <>
      <span className="flex min-w-0 flex-col gap-1 lg:w-48 lg:flex-none">
        <span
          className={`flex items-center gap-1.5 text-[13px] font-bold whitespace-nowrap ${award.won ? 'text-mauve-50' : 'text-mauve-300'}`}
        >
          <Statuette award={award.award} size={16} nomination={!award.won} />
          {award.won
            ? NAMES[award.award]
            : `номинация на ${NAMES[award.award]}`}{' '}
          <span className="font-semibold text-mauve-400">{award.year}</span>
        </span>{' '}
        <span className="line-clamp-2 text-sm leading-snug font-bold text-mauve-100 lg:line-clamp-4">
          {categoryText(award.category)}
        </span>{' '}
        {/* The poster shows the work; a screen reader hears its title. */}
        {work && <span className="sr-only">«{work.title}»</span>}
      </span>
      {/* First on screen, last for a screen reader and in the text. */}
      <Poster
        item={item ?? { poster: '' }}
        sizes="(min-width: 1024px) 160px, 56px"
        className="-order-1 w-14 flex-none self-start rounded-lg! text-[11px] leading-tight lg:w-auto lg:self-stretch"
      />
    </>
  );
  const box =
    'flex w-[280px] flex-none gap-3 rounded-xl border border-mauve-800 bg-mauve-900 p-2.5 text-left lg:w-auto';
  return (
    <li className="flex flex-none">
      {work?.media && work.tmdb ? (
        <WindowLink
          to={titleTo({ media: work.media, tmdb: work.tmdb })}
          item={item}
          className={`${box} active:scale-[0.98] motion-safe:transition-transform`}
        >
          {body}
        </WindowLink>
      ) : (
        <div className={box}>{body}</div>
      )}
    </li>
  );
}
