import {
  useLayoutEffect,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { cx } from '../../shared/lib/cx';
import { stepInRow } from '../../shared/lib/stepInRow';
import { Popup } from '../../shared/ui/Popup';

/**
 * Кнопка с меню под ней: ссылки или кнопки. На компьютере — панель под правым краем
 * кнопки (кнопка стоит у правого края страницы), на телефоне — панель у нижнего края
 * экрана, поверх полосы статусов. Не шаг истории: закрывают сделанный выбор, Esc и щелчок
 * мимо. Закрывшись, меню оставляет фокус на кнопке. ↓ и ↑ ходят по пунктам, Home и End
 * ведут на крайние.
 */
export function Dropdown(props: {
  /** Сама кнопка: ей возвращают фокус. */
  ref?: RefObject<HTMLButtonElement | null>;
  /** О чём меню, для чтения с экрана: «Порядок». */
  name: string;
  /** Текст кнопки. */
  label: ReactNode;
  /** Вид кнопки: она горит, пока меню открыто. */
  className: (open: boolean) => string;
  /** Отступ кнопки снаружи: меню стоит по краю обёртки, а он должен быть и краем кнопки. */
  outer?: string;
  /** Пункты: ссылки или кнопки, над ними {@link MenuHead}. */
  children: ReactNode;
}) {
  const { ref } = props;
  const [open, setOpen] = useState(false);
  // С открытым меню ушли на другую страницу: на «Назад» оно не встаёт поверх списка (`Kept`).
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <div className={cx('relative flex-none', props.outer)}>
      <button
        ref={ref}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={props.className(open)}
      >
        {props.label}
      </button>
      {open && (
        <Popup
          aria-label={props.name}
          onClose={() => setOpen(false)}
          onKeyDown={(e) =>
            stepInRow(e, ':is(a, button)', [
              'ArrowUp',
              'ArrowDown',
              'Home',
              'End',
            ])
          }
          onClick={(e) => {
            if (e.target instanceof Element && e.target.closest('a, button')) {
              setOpen(false);
            }
          }}
          className="flex max-h-[70vh] flex-col gap-0.5 overflow-y-auto p-1 pb-[max(4px,env(safe-area-inset-bottom))] lg:top-full lg:right-0 lg:mt-2 lg:max-h-[420px] lg:min-w-[220px] lg:origin-top-right lg:pb-1"
        >
          {props.children}
        </Popup>
      )}
    </div>
  );
}

/** Заголовок панели на телефоне: там она далеко от своей кнопки. */
export function MenuHead(props: { children: ReactNode }) {
  return (
    <p className="px-3 pt-1 pb-1.5 text-[13px] font-medium text-mauve-400 lg:hidden">
      {props.children}
    </p>
  );
}
