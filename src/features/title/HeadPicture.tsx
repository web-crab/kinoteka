import type { ReactNode } from 'react';
import { cx } from '../../shared/lib/cx';
import { CardFrame } from '../catalog/CardFrame';

/**
 * Постер или фото в шапке, с волосной линией карточки, — кнопка, которая открывает их поверх
 * страницы. Открывать нечего — кнопка выключена, а не заменена другим элементом: картинка стоит
 * раньше ответа TMDB, и замена загружала бы её заново.
 */
export function HeadPicture(props: {
  label: string;
  disabled: boolean;
  onOpen: () => void;
  children: ReactNode;
}) {
  const { disabled } = props;
  return (
    <button
      type="button"
      disabled={disabled}
      aria-hidden={disabled}
      aria-label={props.label}
      onClick={props.onOpen}
      className={cx(
        'col-start-1 block w-full self-start outline-none',
        disabled ? 'cursor-auto' : 'group',
      )}
    >
      <CardFrame className="block">{props.children}</CardFrame>
    </button>
  );
}
