import {
  AWARD_NAMES,
  toAward,
  toAwards,
  type Award,
  type Awards,
} from '../../shared/domain/awards';
import type { ReactNode } from 'react';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { Laurels } from '../../shared/ui/Laurels';
import { filmAwards } from '../../shared/wikidata/map';
import { useAwards } from '../../shared/wikidata/queries';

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
        'm-0 mt-0.5 list-none p-0 text-[15px] leading-snug',
        props.won ? 'text-mauve-200' : 'text-mauve-400',
      )}
    >
      {[...times].map(([name, n], i) => (
        <li key={name} className="inline">
          {i > 0 && ', '}
          {i > 0 ? name.charAt(0).toLowerCase() + name.slice(1) : name}
          {n > 1 && ` ×${n}`}
        </li>
      ))}
    </ul>
  );
}

/**
 * Строка наград: слева число в лаврах, коралловых у победы и серых у номинаций, как на
 * карточке, справа имя и категории. Победы и номинации отличает знак, линии не нужны.
 */
function Row(props: {
  name: string;
  count: number;
  won: boolean;
  children?: ReactNode;
}) {
  const { won } = props;
  return (
    <div className="grid grid-cols-[3rem_1fr] gap-x-2.5">
      <div className="col-start-2 row-start-1 min-w-0">
        <div
          className={cx(
            'text-base leading-6 font-semibold',
            won ? 'text-mauve-50' : 'text-mauve-400',
          )}
        >
          {props.name}
        </div>
        {props.children}
      </div>{' '}
      <div className="col-start-1 row-start-1 flex h-6 items-center text-[15px] font-semibold tabular-nums">
        <Laurels nomination={!won}>{props.count}</Laurels>
      </div>
    </div>
  );
}

/** Одна премия: победы, под ними номинации своей строкой; без победы — «Оскар, номинации». */
function Prize(props: { award: Award; loading: boolean }) {
  const { award } = props;
  const { wins, noms } = award.categories ?? { wins: [], noms: [] };
  const name = AWARD_NAMES[award.name];
  const own = award.won ? wins : noms;
  return (
    <div className="flex flex-col gap-2.5">
      <Row
        name={award.won ? name : `${name}, номинации`}
        count={award.count}
        won={award.won}
      >
        {props.loading && (
          <div aria-hidden="true" className="mt-2 flex flex-col gap-2.5">
            {Array.from({ length: Math.min(award.count, 4) }, (_, i) => (
              <span
                key={i}
                className="block h-4 rounded bg-mauve-800 motion-safe:animate-pulse"
                style={{ width: `${90 - i * 8}%` }}
              />
            ))}
          </div>
        )}
        {own.length > 0 && <Lines names={own} won={award.won} />}
      </Row>
      {award.won && noms.length > 0 && (
        <Row name="Номинации" count={noms.length} won={false}>
          <Lines names={noms} won={false} />
        </Row>
      )}
    </div>
  );
}

/**
 * Награды рядом с описанием, таким же разделом: каждая премия с числом и категориями,
 * сначала победы. Общее число у заголовка — только когда премий несколько. Числа — из карточки, категории «Глобусов» — из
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
        {awards.list.length > 1 && (
          <Laurels nomination={!awards.won}>{awards.count}</Laurels>
        )}
      </h3>
      <div className="flex flex-col gap-5">
        {awards.list.map((award) => (
          <Prize
            key={award.name}
            award={award}
            loading={award.name === 'oscar' && wd.isPending && imdb !== null}
          />
        ))}
      </div>
    </section>
  );
}
