import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

/**
 * Полоска на месте строки, которой ещё нет. Место занимает сама строка, невидимая, со своим
 * шрифтом и переносами: когда она проступит, ничего вокруг не сдвинется. Слова известны не
 * всегда: без `children` ширину задаёт `className`. Мигает тот, кто ставит полоски, разом.
 */
export function Blank(props: { className?: string; children?: ReactNode }) {
  const { children } = props;
  // Сколько строк выйдет, знает только браузер: полосок с запасом, лишние срезает коробка.
  const bars = children ? ['w-full', 'w-3/4', 'w-3/4'] : ['w-full'];
  return (
    <span
      aria-hidden="true"
      className={cx('relative block max-w-full', props.className ?? 'w-fit')}
    >
      <span className="invisible">{children ?? '\u00a0'}</span>
      <span className="absolute inset-0 overflow-hidden">
        {bars.map((width, i) => (
          <span key={i} className="flex h-[1lh] items-center">
            <span className={cx('h-[0.7em] rounded-md bg-mauve-800', width)} />
          </span>
        ))}
      </span>
    </span>
  );
}
