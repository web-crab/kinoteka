import { useServices } from '../../app/context';
import { cx } from '../lib/cx';
import { ACTION, INK } from './buttonClass';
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
        'pointer-events-none fixed left-1/2 z-[102] flex w-max max-w-[90vw] items-center gap-4 -translate-x-1/2 rounded-xl bg-mauve-100 px-4 py-2.5 text-sm font-medium text-mauve-950 tv:px-5 tv:text-lg transition-opacity duration-200 motion-reduce:transition-none',
        // На телефоне — над нижней полосой каталога; лист эту полосу закрывает.
        props.sheetId
          ? 'bottom-[calc(20px+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(68px+env(safe-area-inset-bottom))] lg:bottom-[calc(20px+env(safe-area-inset-bottom))]',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      {active && toast ? (
        <span key={toast.id} className="min-w-0 break-words">
          {toast.text}
        </span>
      ) : null}
      {active && toast?.undo && (
        <button
          type="button"
          // Кнопка пропадает сама, и фокус пропал бы с ней: пульт и Tab её обходят, как уголок
          // карточки. Перед удалением и объединением тегов стоит вопрос.
          tabIndex={-1}
          // Гаснет вместе с текстом: без кнопки плашка сузилась бы на глазах.
          inert={!visible}
          onClick={toast.undo}
          className={cx(
            ACTION,
            INK,
            'pointer-events-auto -my-2.5 -mr-4 h-11 flex-none rounded-r-xl px-4 underline underline-offset-4 hover:bg-mauve-200 active:opacity-70 motion-safe:transition-opacity tv:-mr-5 tv:h-12 tv:px-5',
          )}
        >
          Отменить
        </button>
      )}
    </div>
  );
}
