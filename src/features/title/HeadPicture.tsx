import { Images } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';
import { CardFrame } from '../catalog/CardFrame';

/**
 * Постер или фото в шапке, с волосной линией карточки. Картинок больше одной — это кнопка,
 * которая открывает все поверх страницы, их число в её углу. Одна — кнопка выключена, а не
 * заменена другим элементом: постер стоит раньше ответа TMDB, и замена загружала бы его
 * заново.
 */
export function HeadPicture(props: {
  /** «Фото», «Постеры»: кнопка называется «Постеры: 12». */
  name: string;
  count: number;
  onOpen: () => void;
  children: ReactNode;
}) {
  const { name, count } = props;
  const many = count > 1;
  return (
    <button
      type="button"
      disabled={!many}
      aria-hidden={!many}
      aria-label={`${name}: ${count}`}
      onClick={props.onOpen}
      className={cx(
        'col-start-1 block w-full self-start outline-none',
        many ? 'group' : 'cursor-auto',
      )}
    >
      <CardFrame className="block">
        {props.children}
        {many && (
          <span
            aria-hidden="true"
            className="absolute right-2 bottom-2 inline-flex h-7 items-center gap-1.5 rounded-full bg-mauve-950/85 px-2.5 text-xs font-medium text-mauve-50 tabular-nums"
          >
            <Images size={14} strokeWidth={2.2} />
            {count}
          </span>
        )}
      </CardFrame>
    </button>
  );
}
