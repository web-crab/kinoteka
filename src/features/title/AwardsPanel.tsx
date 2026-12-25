import {
  AWARD_NAMES,
  toAward,
  toAwards,
  type Award,
  type Awards,
} from '../../shared/domain/awards';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { Laurels } from '../../shared/ui/Laurels';
import { filmAwards } from '../../shared/wikidata/map';
import { useAwards } from '../../shared/wikidata/queries';

/** Число после имени: «Оскар 11»; у номинаций оно тише. */
function Num(props: { children: number; won: boolean }) {
  return (
    <span
      className={cx(
        'font-semibold tabular-nums',
        props.won ? 'text-mauve-50' : 'text-mauve-500',
      )}
    >
      {props.children}
    </span>
  );
}

/**
 * Категории текстом, несколько строк вместо столбца: первая как есть, остальные со строчной
 * буквы. Взятая не раз (два актёра фильма) стоит один раз, с числом.
 */
function Lines(props: { names: readonly string[]; won: boolean }) {
  const times = new Map<string, number>();
  for (const name of props.names) times.set(name, (times.get(name) ?? 0) + 1);
  return (
    <ul
      className={cx(
        'm-0 mt-1 list-none p-0 text-[15px] leading-snug',
        props.won ? 'text-mauve-300' : 'text-mauve-400',
      )}
    >
      {[...times].map(([name, n], i) => (
        <li key={name} className="inline">
          {i > 0 && ', '}
          {i > 0 ? name.charAt(0).toLowerCase() + name.slice(1) : name}
          {n > 1 && (
            <>
              {' '}
              <Num won={props.won}>{n}</Num>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Одна премия: сколько («Оскар 11»; без победы — «Оскар, номинации 2») и за что. */
function Prize(props: { award: Award; loading: boolean }) {
  const { award } = props;
  const { wins, noms } = award.categories ?? { wins: [], noms: [] };
  return (
    <div className="border-t border-mauve-800 py-3">
      <div
        className={cx(
          'text-[15px] font-semibold',
          award.won ? 'text-mauve-50' : 'text-mauve-400',
        )}
      >
        {AWARD_NAMES[award.name]}
        {!award.won && ', номинации'} <Num won={award.won}>{award.count}</Num>
      </div>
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
      {wins.length > 0 && <Lines names={wins} won />}
      {award.won && noms.length > 0 && (
        <div className="mt-2 text-sm font-semibold text-mauve-400">
          Номинации <Num won={false}>{noms.length}</Num>
        </div>
      )}
      {noms.length > 0 && <Lines names={noms} won={false} />}
    </div>
  );
}

/**
 * Награды рядом с описанием, таким же разделом: все вместе между лаврами, затем каждая
 * премия с категориями, сначала победы. Числа — из карточки, категории «Глобусов» — из
 * памяти, «Оскаров» — из Wikidata (первый раз 3–8 с, до них серые полоски). «Эмми» у сериала
 * десятки, и Wikidata знает не все: только число. Нет наград — нет раздела.
 */
export function AwardsPanel(props: {
  media: Media;
  imdb: string | null;
  /** Награды из карточки записи. */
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
  return (
    <section
      aria-label="Награды"
      className="lg:ml-auto lg:w-[320px] lg:flex-none @min-[1400px]:w-[400px]"
    >
      <h3 className={HEAD}>
        Награды
        <Laurels nomination={!awards.won}>{awards.count}</Laurels>
      </h3>
      {awards.list.map((award) => (
        <Prize
          key={award.name}
          award={award}
          loading={award.name === 'oscar' && wd.isPending && imdb !== null}
        />
      ))}
    </section>
  );
}
