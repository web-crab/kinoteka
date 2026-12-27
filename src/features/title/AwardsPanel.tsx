import {
  AWARD_NAMES,
  type Award,
  type Awards,
} from '../../shared/domain/awards';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { Laurels } from '../../shared/ui/Laurels';

/**
 * Категории столбцом, каждая с новой строки. Взятая не раз (два актёра фильма) стоит один
 * раз, с тихим числом после имени, как счётчики на сайте.
 */
function Lines({ names }: { names: readonly string[] }) {
  const times = new Map<string, number>();
  for (const name of names) times.set(name, (times.get(name) ?? 0) + 1);
  return (
    <ul className="m-0 mt-0.5 list-none p-0 text-sm leading-snug text-mauve-200">
      {[...times].map(([name, n]) => (
        <li key={name}>
          {name}
          {n > 1 && <span className="text-mauve-400"> {n}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Одна премия: слева число в лаврах, как на карточке, справа имя и категории. */
function Prize({ award }: { award: Award }) {
  const { won, count, categories } = award;
  const names = (won ? categories?.wins : categories?.noms) ?? [];
  return (
    <div className="grid grid-cols-[3rem_1fr] gap-x-2.5">
      <div className="col-start-2 row-start-1 min-w-0">
        <div className="text-base leading-6 font-semibold text-mauve-50">
          {AWARD_NAMES[award.name]}
        </div>
        {names.length > 0 && <Lines names={names} />}
      </div>{' '}
      <div className="col-start-1 row-start-1 flex h-6 items-center text-[15px] font-semibold tabular-nums">
        <Laurels nomination={!won}>{count}</Laurels>
      </div>
    </div>
  );
}

/**
 * Награды рядом с описанием, таким же разделом: каждая премия с числом и категориями,
 * только победы. Когда ни одной победы нет ни в одной премии, раздел — «Номинации»; от
 * наград его отличают заголовок и серые ветви. Общего числа нет: оно на карточке. Всё —
 * из памяти. Нет ни наград, ни номинаций — нет раздела.
 */
export function AwardsPanel({ awards }: { awards: Awards | null }) {
  if (!awards) return null;
  const title = awards.won ? 'Награды' : 'Номинации';
  const shown = awards.list.filter((award) => award.won === awards.won);
  return (
    <section
      aria-label={title}
      className="lg:ml-auto lg:w-[320px] lg:flex-none @min-[1400px]:w-[400px]"
    >
      <h3 className={HEAD}>{title}</h3>
      <div className="flex flex-col gap-5">
        {shown.map((award) => (
          <Prize key={award.name} award={award} />
        ))}
      </div>
    </section>
  );
}
