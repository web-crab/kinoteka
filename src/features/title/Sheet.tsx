import { FocusScope } from '@radix-ui/react-focus-scope';
import type { MouseEvent, ReactNode } from 'react';
import { useClose } from '../../app/pages';
import { cx } from '../../shared/lib/cx';
import { ToastViewport } from '../../shared/ui/ToastViewport';
import { useModal } from '../../shared/ui/useModal';

/**
 * Лист поверх страницы, во весь экран, со своим адресом: кадры, фото, постер, трейлер. Esc —
 * шаг назад.
 */
export function Sheet(props: {
  label: string;
  className: string;
  onClick?: (e: MouseEvent<HTMLDialogElement>) => void;
  children: ReactNode;
}) {
  const close = useClose();
  const [ref, id] = useModal();
  return (
    // Tab ходит по кругу: сам диалог выпускал бы его в панель браузера.
    <FocusScope asChild loop>
      <dialog
        ref={ref}
        aria-label={props.label}
        className={cx('sheet', props.className)}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        // Лист открыли с пульта и ещё держат OK, а фокус уже на «Закрыть»: браузер нажимал бы её
        // на каждый повтор клавиши.
        onKeyDown={(e) => {
          if (e.repeat && e.key === 'Enter') e.preventDefault();
        }}
        onClick={props.onClick}
      >
        {props.children}
        {/* Верхний слой: пока лист открыт, сообщения видны здесь. */}
        <ToastViewport sheetId={id} />
      </dialog>
    </FocusScope>
  );
}
