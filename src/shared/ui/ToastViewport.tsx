import { useServices } from '../../app/context';
import { cx } from '../lib/cx';
import { useStore } from '../store/store';
import { sheetStack } from './layers';

/**
 * Тост. Открытый лист — модальный <dialog> в верхнем слое, поэтому у каждого листа
 * своя область тоста внутри него; текст показывает только самый верхний слой.
 * Когда тост гаснет, решает хранилище (`notify`), а не область: новая область
 * не покажет старый текст. Стоит над загрузкой и входом (у них z-index 100 и 101).
 */
export function ToastViewport(props: { sheetId?: string }) {
  const toast = useStore(useServices().toasts);
  const top = useStore(sheetStack).at(-1);
  const active = props.sheetId ? top === props.sheetId : top === undefined;

  const visible = active && toast !== null && !toast.done;
  return (
    <div
      role="status"
      data-visible={visible}
      className={cx(
        'pointer-events-none fixed left-1/2 z-[102] w-max max-w-[90vw] -translate-x-1/2 rounded-xl bg-mauve-100 px-4 py-2.5 text-sm font-medium text-mauve-950 transition-opacity duration-200 motion-reduce:transition-none',
        // На телефоне — над нижней полосой каталога; лист эту полосу закрывает.
        props.sheetId
          ? 'bottom-[calc(20px+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(70px+env(safe-area-inset-bottom))] lg:bottom-[calc(20px+env(safe-area-inset-bottom))]',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      {active && toast ? (
        <span key={toast.id} className="flex items-center gap-3">
          <span className="min-w-0 break-words">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              // Гаснущую не нажать ни мышью, ни с клавиатуры.
              inert={!visible}
              onClick={toast.undo}
              className="pointer-events-auto -my-2.5 -mr-4 h-11 flex-none rounded-xl px-4 font-semibold underline decoration-mauve-400 underline-offset-4 hover:decoration-mauve-950 active:scale-[0.98] motion-safe:transition-transform"
            >
              Отменить
            </button>
          )}
        </span>
      ) : null}
    </div>
  );
}
