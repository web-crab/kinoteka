import { useQuery } from '@tanstack/react-query';
import { useOmdb, useWikidata } from '../../app/context';
import { awardText, plural } from '../../shared/domain/titleMeta';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { omdbOptions } from '../../shared/omdb/queries';
import { Medal } from '../../shared/ui/Medal';
import { filmAwards } from '../../shared/wikidata/map';
import { awardsOptions } from '../../shared/wikidata/queries';

const NO_LIST = { wins: [] as string[], noms: [] as string[] };

const ITEM =
  'relative pl-[25px] text-sm leading-[1.3] text-mauve-200 before:absolute before:top-[7px] before:left-2 before:size-1 before:rounded-full before:bg-mauve-500';

function Lines(props: { names: readonly string[] }) {
  return (
    <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
      {props.names.map((name) => (
        <li key={name} className={ITEM}>
          {name}
        </li>
      ))}
    </ul>
  );
}

/**
 * The Oscars of a film (the Emmys of a series) at the right of the header: the number from
 * OMDb (it comes fast), the categories from Wikidata (first time 3–8 s; grey bars until).
 * A series shows the number alone. No number and no entries: no panel.
 */
export function AwardsPanel(props: { media: Media; imdb: string | null }) {
  const { media, imdb } = props;
  const name = media === 'movie' ? 'oscar' : 'emmy';
  const omdbClient = useOmdb();
  const wikidata = useWikidata();
  const omdb = useQuery(omdbOptions(omdbClient, imdb ?? undefined));
  // A series' Emmys are dozens, and Wikidata knows only some: the number alone.
  const wd = useQuery(awardsOptions(media === 'movie' ? wikidata : null, imdb));
  const fromOmdb = omdb.data?.award?.name === name ? omdb.data.award : null;
  const list = wd.data ? filmAwards(wd.data, 'oscar') : NO_LIST;
  const head =
    fromOmdb ??
    (list.wins.length
      ? { name, won: true, count: list.wins.length }
      : list.noms.length
        ? { name, won: false, count: list.noms.length }
        : null);
  if (!head) return null;
  const solo = media === 'tv';
  const loading = !solo && wd.isPending && imdb !== null;
  return (
    <section
      aria-label="Награды"
      className={cx(
        'relative z-[3] col-span-full rounded-2xl border border-mauve-800 bg-mauve-900 lg:flex-none lg:self-start lg:bg-mauve-950/80',
        solo
          ? 'justify-self-start px-4 py-2.5 lg:ml-auto'
          : 'px-4 pt-3.5 pb-3 lg:ml-auto lg:w-[280px]',
      )}
    >
      <div className="flex items-center gap-2 text-[15px] font-bold text-mauve-50">
        {head.won && <Medal className="size-[17px]" />}
        {awardText(head)}
      </div>
      {loading ? (
        <div aria-hidden="true" className="mt-2.5 flex flex-col gap-2.5">
          {Array.from({ length: Math.min(head.count, 4) }, (_, i) => (
            <span
              key={i}
              className="ml-[25px] block h-3 rounded bg-mauve-800 motion-safe:animate-pulse"
              style={{ width: `${70 - i * 8}%` }}
            />
          ))}
        </div>
      ) : (
        !solo && (
          <>
            {head.won && list.wins.length > 0 && <Lines names={list.wins} />}
            {head.won && list.noms.length > 0 && (
              <div className="mt-2.5 text-sm font-bold text-mauve-300">
                {plural(
                  list.noms.length,
                  'номинация',
                  'номинации',
                  'номинаций',
                )}
              </div>
            )}
            {list.noms.length > 0 && <Lines names={list.noms} />}
          </>
        )
      )}
    </section>
  );
}
