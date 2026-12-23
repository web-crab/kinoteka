import {
  nominationsText,
  toAward,
  type Award,
} from '../../shared/domain/awards';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { Statuette } from '../../shared/ui/Statuette';
import { filmAwards } from '../../shared/wikidata/map';
import { useAwards } from '../../shared/wikidata/queries';

const NO_LIST = { wins: [] as string[], noms: [] as string[] };

/**
 * The categories in running text, a few lines instead of a column: the first as written,
 * the rest in small letters.
 */
function Lines(props: { names: readonly string[]; dim?: boolean }) {
  return (
    <ul
      className={cx(
        'm-0 mt-1.5 list-none p-0 text-sm leading-snug',
        props.dim ? 'text-mauve-300' : 'text-mauve-100',
      )}
    >
      {props.names.map((name, i) => (
        <li key={name} className="inline">
          {i > 0 && ', '}
          {i > 0 ? name.charAt(0).toLowerCase() + name.slice(1) : name}
        </li>
      ))}
    </ul>
  );
}

/**
 * The Oscars of a film (the Emmys of a series) beside the plot: the number from
 * the title's card (the memory's Oscars, OMDb's Emmys: at once), the categories from
 * Wikidata (first time 3–8 s; grey bars until). A series shows the number alone. No number
 * and no entries: no panel.
 */
export function AwardsPanel(props: {
  media: Media;
  imdb: string | null;
  /** The title's card's award. */
  award: Award | null;
}) {
  const { media, imdb } = props;
  const name = media === 'movie' ? 'oscar' : 'emmy';
  // A series' Emmys are dozens, and Wikidata knows only some: the number alone.
  const wd = useAwards(media === 'movie' ? imdb : null);
  const fromCard = props.award?.name === name ? props.award : null;
  const list = wd.data ? filmAwards(wd.data, 'oscar') : NO_LIST;
  const head =
    fromCard ??
    (list.wins.length
      ? toAward(name, true, list.wins.length)
      : list.noms.length
        ? toAward(name, false, list.noms.length)
        : null);
  if (!head) return null;
  const solo = media === 'tv';
  const loading = !solo && wd.isPending && imdb !== null;
  return (
    <section
      aria-label="Награды"
      className={cx(
        'rounded-xl border border-mauve-800 bg-mauve-900 lg:ml-auto lg:flex-none',
        solo ? 'self-start px-4 py-2.5' : 'px-4 py-3.5 lg:w-[320px]',
      )}
    >
      <div className="flex items-center gap-2 text-[15px] font-bold text-mauve-50">
        {head.won && <Statuette award={head.name} size={20} />}
        {head.text}
      </div>
      {loading ? (
        <div aria-hidden="true" className="mt-2.5 flex flex-col gap-2.5">
          {Array.from({ length: Math.min(head.count, 4) }, (_, i) => (
            <span
              key={i}
              className="block h-4 rounded bg-mauve-800 motion-safe:animate-pulse"
              style={{ width: `${70 - i * 8}%` }}
            />
          ))}
        </div>
      ) : (
        !solo && (
          <>
            {head.won && list.wins.length > 0 && <Lines names={list.wins} />}
            {head.won && list.noms.length > 0 && (
              <div className="mt-3 text-sm font-bold text-mauve-100">
                {nominationsText(list.noms.length)}
              </div>
            )}
            {list.noms.length > 0 && <Lines names={list.noms} dim />}
          </>
        )
      )}
    </section>
  );
}
