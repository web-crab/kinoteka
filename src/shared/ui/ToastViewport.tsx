import { Link } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import { useServices } from '../../app/context';
import type { ToastMark } from '../../app/services';
import { statusInfo } from '../domain/labels';
import { cx } from '../lib/cx';
import { ACTION } from './buttonClass';
import { useStore } from '../store/store';
import { sheetStack } from './layers';
import { RAISED } from './plate';
import { StatusIcon } from './StatusIcon';

function Mark(props: { mark: ToastMark }) {
  const { mark } = props;
  if (mark === 'trouble') {
    return (
      <TriangleAlert
        aria-hidden="true"
        size={20}
        strokeWidth={2.2}
        // Залит; «!» — цветом плашки, иначе заливка его съела бы.
        className="flex-none fill-current text-red-400 [&>path:not(:first-child)]:stroke-mauve-800"
      />
    );
  }
  return (
    <StatusIcon
      status="later"
      color={
        mark === 'left' ? 'var(--color-mauve-400)' : statusInfo('later').color
      }
      size={20}
      solid
    />
  );
}

/** Кнопка тоста, она же ссылка в настройки: правый край плашки целиком. */
const BUTTON = cx(
  ACTION,
  'pointer-events-auto -my-2.5 -mr-4 inline-flex min-h-11 flex-none items-center self-stretch rounded-r-2xl px-4 underline underline-offset-4 hover:bg-mauve-700 active:opacity-70 motion-safe:transition-opacity tv:-mr-5 tv:px-5',
);

/**
 * Тост. Открытый лист — модальный <dialog> в верхнем слое, поэтому у каждого листа
 * своя область тоста внутри него; текст показывает только самый верхний слой.
 * Когда тост гаснет, решает хранилище (`notify`), а не область: новая область
 * не покажет старый текст. Стоит над загрузкой и входом (у них z-index 100 и 101).
 */
export function ToastViewport(props: { sheetId?: string }) {
  const { toasts, holdToast, hideToast } = useServices();
  const toast = useStore(toasts);
  const top = useStore(sheetStack).at(-1);
  const active = props.sheetId ? top === props.sheetId : top === undefined;

  const visible = active && toast !== null && !toast.done;
  const button = {
    // Под указателем и в фокусе тост ждёт: кнопка не пропадёт из-под них.
    onPointerEnter: () => holdToast(true),
    onPointerLeave: () => holdToast(false),
    onFocus: () => holdToast(true),
    onBlur: () => holdToast(false),
    // Гаснет вместе с текстом: без кнопки плашка сузилась бы на глазах.
    inert: !visible,
    // Круг Tab в листе (`FocusScope`) `inert` не замечает и встал бы на погасшей кнопке.
    tabIndex: visible ? undefined : -1,
    className: BUTTON,
  };
  return (
    <div
      role="status"
      data-visible={visible}
      className={cx(
        'pointer-events-none fixed left-1/2 z-[102] flex w-max max-w-[90vw] items-center gap-4 -translate-x-1/2 rounded-2xl bg-mauve-800 px-4 py-2.5 text-sm font-medium text-mauve-50 tv:px-5 tv:text-lg transition-[opacity,translate] duration-200',
        RAISED,
        // На телефоне — над нижней полосой каталога; лист эту полосу закрывает.
        props.sheetId
          ? 'bottom-[calc(20px+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(68px+env(safe-area-inset-bottom))] lg:bottom-[calc(20px+env(safe-area-inset-bottom))]',
        !visible && 'opacity-0 motion-safe:translate-y-2',
      )}
    >
      {active && toast ? (
        <span key={toast.id} className="flex min-w-0 items-center gap-3">
          {toast.mark && <Mark mark={toast.mark} />}
          <span className="min-w-0 break-words">{toast.text}</span>
        </span>
      ) : null}
      {active && toast?.undo && (
        <button type="button" {...button} onClick={toast.undo}>
          Отменить
        </button>
      )}
      {active && toast?.settings && (
        <Link to="/settings" {...button} onClick={hideToast}>
          Настройки
        </Link>
      )}
    </div>
  );
}
