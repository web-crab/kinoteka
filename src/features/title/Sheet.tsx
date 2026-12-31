import { FocusScope } from '@radix-ui/react-focus-scope';
import { X } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { useClose } from '../../app/pages';
import { cx } from '../../shared/lib/cx';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';
import { ToastViewport } from '../../shared/ui/ToastViewport';
import { useModal } from '../../shared/ui/useModal';

/**
 * «Закрыть», у всех слоёв в одном месте: правый верхний угол, мимо выреза телефона. Пока картинку
 * тянут вниз, гаснет (`usePull`). Без `onClick` — у постера: щелчок по кнопке ловит сам лист.
 */
export function CloseButton(props: { onClick?: () => void }) {
  return (
    <button
      type="button"
      data-fades
      aria-label="Закрыть"
      onClick={props.onClick}
      className={cx(
        'absolute top-[calc(12px+env(safe-area-inset-top))] right-[max(16px,env(safe-area-inset-right))] z-[3]',
        ICON_BUTTON,
      )}
    >
      <X size={18} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}

/**
 * Кадры, постер и трейлер проступают, а не вспыхивают; закрываются сразу, как всё на сайте.
 * Затемнение браузера под ними не нужно: оно вставало бы раньше самого слоя.
 */
export const FADE_IN =
  'transition-opacity duration-200 backdrop:bg-transparent starting:opacity-0';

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
