import type { ReactNode, Ref } from 'react';
import { cx } from '../lib/cx';

export interface FilterChip {
  key: string;
  label: string;
  /** Сколько записей оставит чип: на экране числа нет, но при нуле чип выключен. */
  count: number;
  selected: boolean;
  /** Подсказка: что значит слово. */
  hint?: string;
}

export interface FilterChipGroup {
  key: string;
  /** Что выбирает группа, для программы чтения с экрана: «Тон». */
  label: string;
  chips: readonly FilterChip[];
}

/** Один чип; последним и первым в своём ряду он скруглён. `number` — число тихо после слова. */
export function Chip(props: {
  chip: FilterChip;
  number?: number;
  onToggle(): void;
}) {
  const { chip, number } = props;
  return (
    <button
      type="button"
      aria-pressed={chip.selected}
      title={chip.hint}
      disabled={chip.count === 0 && !chip.selected}
      onClick={props.onToggle}
      className="group/chip inline-flex h-10 flex-none items-center rounded-md bg-mauve-800/80 px-[15px] text-[15px] font-medium whitespace-nowrap text-mauve-300 first:rounded-l-[23px] first:pl-[18px] last:rounded-r-[23px] last:pr-[18px] enabled:not-aria-pressed:hover:bg-mauve-700/70 enabled:not-aria-pressed:hover:text-mauve-50 enabled:active:scale-[0.97] disabled:cursor-default disabled:bg-mauve-900/50 disabled:text-mauve-600 aria-pressed:bg-mauve-100 aria-pressed:font-semibold aria-pressed:text-mauve-950 motion-safe:transition-transform @min-[1400px]:h-[46px] @min-[1400px]:px-[18px] @min-[1400px]:text-lg @min-[1400px]:first:pl-[21px] @min-[1400px]:last:pr-[21px]"
    >
      {chip.label}
      {number !== undefined && (
        <>
          {' '}
          <span className="ml-[7px] font-medium text-mauve-400 tabular-nums group-disabled/chip:text-inherit group-aria-pressed/chip:text-mauve-600">
            {number}
          </span>
        </>
      )}
    </button>
  );
}

/**
 * Чипы фильтров. Группа — один фильтр («Тон», «Эпоха»): её чипы стоят в 2 px друг от друга
 * и вместе закруглены; фильтр из одного варианта — отдельная пилюля. Выбранный чип
 * светлый, с тёмным текстом (`aria-pressed`).
 *
 * Чип, который ничего не найдёт (`count` 0), темнее остальных и не нажимается: ни наведения,
 * ни нажатия, пульт и Tab его обходят. Выбранный нажимается с любым числом, иначе его было
 * бы не снять.
 *
 * Круглые концы 23 px — под чип широкой страницы (46 px): у обычного, 40 px, браузер ужимает их сам.
 */
export function FilterChips<G extends FilterChipGroup>({
  ref,
  ...props
}: {
  ref?: Ref<HTMLDivElement>;
  /** Что это за ряд, для программы чтения с экрана: «Фильтры». */
  label: string;
  groups: readonly G[];
  onToggle(chip: G['chips'][number]): void;
  className?: string;
  /** `data-scroll-restoration-id` ряда. */
  scrollId?: string;
  /** Что стоит в ряду после чипов: «Сбросить». */
  children?: ReactNode;
}) {
  return (
    <div
      ref={ref}
      role="group"
      aria-label={props.label}
      data-scroll-restoration-id={props.scrollId}
      className={cx('flex flex-wrap items-center gap-2', props.className)}
    >
      {props.groups.map((group) => (
        <div
          key={group.key}
          role="group"
          aria-label={group.label}
          className="inline-flex flex-none gap-0.5"
        >
          {group.chips.map((chip) => (
            <Chip
              key={chip.key}
              chip={chip}
              onToggle={() => props.onToggle(chip)}
            />
          ))}
        </div>
      ))}
      {props.children}
    </div>
  );
}
