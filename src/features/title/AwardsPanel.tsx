import {
  awardsText,
  nominationsText,
  toAward,
  toAwards,
  type Award,
  type Awards,
} from '../../shared/domain/awards';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { Laurels } from '../../shared/ui/Laurels';
import { filmAwards } from '../../shared/wikidata/map';
import { useAwards } from '../../shared/wikidata/queries';

/** The same category more than once (two actors of a film): once, with the times. */
function counted(names: readonly string[]): string[] {
  const times = new Map<string, number>();
  for (const name of names) times.set(name, (times.get(name) ?? 0) + 1);
  return [...times].map(([name, n]) => (n > 1 ? `${name} — ${n}` : name));
}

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
      {counted(props.names).map((name, i) => (
        <li key={name} className="inline">
          {i > 0 && ', '}
          {i > 0 ? name.charAt(0).toLowerCase() + name.slice(1) : name}
        </li>
      ))}
    </ul>
  );
}

/** «4 «Оскара»» → «4» and «Оскара», the number to stand between the laurels. */
function Count(props: { text: string; won: boolean }) {
  const [, count, words] = /^(\d+)\s(.*)$/.exec(props.text) ?? [];
  return (
    <div className="flex items-center gap-2 text-[15px] font-bold text-mauve-50">
      <Laurels nomination={!props.won}>{count}</Laurels> {words}
    </div>
  );
}

/** One prize: how many (`head` says it when it is the only one), and for what. */
function Prize(props: { award: Award; alone: boolean; loading: boolean }) {
  const { award, alone } = props;
  const { wins, noms } = award.categories ?? { wins: [], noms: [] };
  return (
    <div className={cx(!alone && 'mt-3 border-t border-mauve-800 pt-2.5')}>
      {!alone && (
        <div
          className={cx(
            'text-sm font-bold',
            award.won ? 'text-mauve-50' : 'text-mauve-300',
          )}
        >
          {award.text}
        </div>
      )}
      {props.loading && (
        <div aria-hidden="true" className="mt-2.5 flex flex-col gap-2.5">
          {Array.from({ length: Math.min(award.count, 4) }, (_, i) => (
            <span
              key={i}
              className="block h-4 rounded bg-mauve-800 motion-safe:animate-pulse"
              style={{ width: `${70 - i * 8}%` }}
            />
          ))}
        </div>
      )}
      {wins.length > 0 && <Lines names={wins} />}
      {award.won && noms.length > 0 && (
        <div className="mt-2 text-sm font-bold text-mauve-300">
          {nominationsText(noms.length)}
        </div>
      )}
      {noms.length > 0 && <Lines names={noms} dim />}
    </div>
  );
}

/**
 * A title's awards beside the plot: all together between the laurels, then each prize with
 * its categories; one prize alone needs no sum. The numbers are the card's, the Globes' and
 * the Annies' categories the memory's; the Oscars' come from Wikidata (first time 3–8 s;
 * grey bars until). A series' Emmys are dozens, and Wikidata knows only some: the number
 * alone. No awards: no panel.
 */
export function AwardsPanel(props: {
  media: Media;
  imdb: string | null;
  /** The title's card's awards. */
  awards: Awards | null;
}) {
  const { media, imdb } = props;
  const wd = useAwards(media === 'movie' ? imdb : null);
  const list = props.awards?.list ?? [];
  const known = list.find((a) => a.name === 'oscar');
  const categories = wd.data && filmAwards(wd.data, 'oscar');
  const found =
    categories && (categories.wins.length || categories.noms.length);
  const oscar =
    known ??
    (found ? toAward('oscar', categories.wins.length > 0, found) : undefined);
  const awards = toAwards([
    ...(oscar ? [{ ...oscar, categories }] : []),
    ...list.filter((a) => a !== known),
  ]);
  if (!awards) return null;
  const alone = awards.list.length === 1;
  const bare = alone && awards.list[0]!.name === 'emmy';
  return (
    <section
      aria-label="Награды"
      className={cx(
        'rounded-xl border border-mauve-800 bg-mauve-900 lg:ml-auto lg:flex-none',
        bare ? 'self-start px-4 py-2.5' : 'px-4 py-3.5 lg:w-[320px]',
      )}
    >
      <Count
        won={awards.won}
        text={
          alone
            ? awards.text
            : awards.won
              ? awardsText(awards.count)
              : nominationsText(awards.count)
        }
      />
      {awards.list.map((award) => (
        <Prize
          key={award.name}
          award={award}
          alone={alone}
          loading={award.name === 'oscar' && wd.isPending && imdb !== null}
        />
      ))}
    </section>
  );
}
