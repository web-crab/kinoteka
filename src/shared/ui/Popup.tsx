import { DismissableLayer } from '@radix-ui/react-dismissable-layer';
import { FocusScope } from '@radix-ui/react-focus-scope';
import type { ComponentProps } from 'react';
import { cx } from '../lib/cx';
import { RAISED } from './plate';

/**
 * Панель открытого меню: стоит, пока меню открыто. На телефоне — у нижнего края, на компьютере —
 * там, где скажет само меню. Появляется: на компьютере чуть вырастает из своей кнопки (`origin-…` —
 * у самого меню), на телефоне приподнимается от края. Уходит сразу: человек уже выбрал. Кто просил
 * меньше движения, видит одно проявление.
 *
 * Клавиатуру и щелчки держит Radix. Фокус встаёт на первую кнопку, а в меню из ссылок — на саму
 * панель, Tab ходит по кругу внутри, закрытое меню возвращает его туда, где он был. Страница под
 * меню не нажимается: щелчок мимо только закрывает его.
 */
export function Popup(
  props: ComponentProps<'div'> & {
    onClose(): void;
    /** Esc закрывает не всё сразу: `preventDefault` оставляет меню открытым. */
    onEsc?(e: KeyboardEvent): void;
  },
) {
  const { onClose, onEsc, className, ...panel } = props;
  return (
    <DismissableLayer
      asChild
      disableOutsidePointerEvents
      onEscapeKeyDown={onEsc}
      onDismiss={onClose}
    >
      <FocusScope asChild loop trapped>
        <div
          role="group"
          {...panel}
          className={cx(
            'fixed inset-x-0 bottom-0 z-30 outline-none rounded-t-xl bg-mauve-900 lg:absolute lg:inset-x-auto lg:bottom-auto lg:rounded-xl',
            'transition-[opacity,scale,translate] starting:opacity-0 motion-safe:max-lg:starting:translate-y-6 motion-safe:lg:starting:scale-[0.97]',
            RAISED,
            className,
          )}
        />
      </FocusScope>
    </DismissableLayer>
  );
}
