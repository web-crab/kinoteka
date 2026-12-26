import {
  AWARD_NAMES,
  type Award,
  type Awards,
} from '../../shared/domain/awards';
import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { Laurels } from '../../shared/ui/Laurels';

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
function Prize({ award }: { award: Award }) {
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
 * сначала победы. Общее число у заголовка — только когда премий несколько. Всё — из
 * памяти, как на карточке. Нет наград — нет раздела.
 */
export function AwardsPanel({ awards }: { awards: Awards | null }) {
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
          <Prize key={award.name} award={award} />
        ))}
      </div>
    </section>
  );
}
