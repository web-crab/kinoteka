import { useFold } from '../../app/pages';
import {
  AWARD_NAMES,
  categoryLines,
  type Award,
  type Awards,
} from '../../shared/domain/awards';
import { plural } from '../../shared/domain/titleMeta';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { COUNT } from '../../shared/ui/buttonClass';
import { FoldRow } from '../../shared/ui/FoldButton';
import { Laurels } from '../../shared/ui/Laurels';

/** Столько самых важных категорий видно сразу. */
const FIRST = 5;

/**
 * Категории столбцом, каждая с новой строки, важные первыми; взятая не раз — с тихим числом
 * после имени, как счётчики на сайте. Длинный столбец свёрнут до первых пяти.
 */
function Lines(props: { award: Award['name']; names: readonly string[] }) {
  const { names } = props;
  const [open, setOpen] = useFold<boolean>(`award-${props.award}`, false);
  const lines = categoryLines(names);
  // Ради одной строки кнопки нет: она заняла бы больше места, чем сама строка.
  const long = lines.length > FIRST + 1;
  return (
    <div className="text-sm tv:text-lg">
      <ul className="m-0 mt-0.5 list-none p-0 leading-snug text-mauve-200">
        {(long && !open ? lines.slice(0, FIRST) : lines).map((line) => (
          <li key={line.name}>
            {line.name}
            {line.count > 1 && <span className={COUNT}> {line.count}</span>}
          </li>
        ))}
      </ul>
      {long && (
        <FoldRow
          open={open}
          more={`Ещё ${plural(lines.length - FIRST, 'категория', 'категории', 'категорий')}`}
          onClick={() => setOpen(!open)}
        />
      )}
    </div>
  );
}

/** Одна премия: слева число в лаврах, как на карточке, справа имя и категории. */
function Prize({ award }: { award: Award }) {
  const { won, count, categories = [] } = award;
  return (
    <div className="grid grid-cols-[3rem_1fr] gap-x-2.5">
      <div className="col-start-2 row-start-1 min-w-0">
        <div className="text-base leading-6 font-semibold text-mauve-50 tv:text-xl tv:leading-7">
          {AWARD_NAMES[award.name]}
        </div>
        {categories.length > 0 && (
          <Lines award={award.name} names={categories} />
        )}
      </div>{' '}
      <div className="col-start-1 row-start-1 flex h-6 items-center text-[15px] font-semibold tabular-nums tv:h-7 tv:text-lg">
        <Laurels nomination={!won}>{count}</Laurels>
      </div>
    </div>
  );
}

/**
 * Награды рядом с описанием, таким же разделом (на телевизоре — сразу за ним, а не у края), а
 * под сезонами сериала (`wide`) — во всю ширину, премии в ряд: только победы, а когда их нет ни
 * в одной премии — «Номинации», с серыми ветвями. Всё — из памяти.
 */
export function AwardsPanel(props: { awards: Awards | null; wide?: boolean }) {
  const { awards, wide } = props;
  if (!awards) return null;
  const title = awards.won ? 'Награды' : 'Номинации';
  return (
    <section
      aria-label={title}
      className={wide ? undefined : 'lg:w-[320px] lg:flex-none tv:w-[400px]'}
    >
      <h2 className={HEAD}>{title}</h2>
      <div
        className={cx(
          'flex flex-col gap-5',
          wide && 'lg:flex-row lg:flex-wrap lg:gap-x-14',
        )}
      >
        {awards.list.map((award) => (
          <Prize key={award.name} award={award} />
        ))}
      </div>
    </section>
  );
}
