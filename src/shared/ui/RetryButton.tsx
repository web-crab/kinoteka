import { RotateCw } from 'lucide-react';
import { useState, type ReactNode, type Ref } from 'react';
import { cx } from '../lib/cx';
import { WAY_OUT } from './buttonClass';

/**
 * Стрелка и слово кнопки повтора. Стрелка крутится, пока ждут ответа, и докручивает начатый
 * оборот: нажатие видно, даже когда снова не вышло сразу. Слово прежнее, ширина тоже.
 */
export function RetryLabel(props: { busy: boolean; children?: ReactNode }) {
  const { busy } = props;
  const [turning, setTurning] = useState(false);
  if (busy && !turning) setTurning(true);
  return (
    <>
      <RotateCw
        aria-hidden="true"
        // Жирнее остальных значков (2.2): так просил пользователь.
        strokeWidth={3}
        className={cx(
          'size-4 flex-none tv:size-5',
          turning &&
            'motion-safe:animate-spin motion-safe:[animation-duration:700ms] motion-reduce:animate-pulse',
        )}
        onAnimationIteration={() => {
          if (!busy) setTurning(false);
        }}
      />
      {props.children ?? 'Ещё раз'}
    </>
  );
}

/**
 * «Ещё раз» после сбоя, одна на весь сайт (выбор пользователя 02.01.2027). Пока ждут ответа, она
 * занята, а не выключена: выключенная гаснет и теряет фокус. Кнопке, которая до сбоя была «Ещё»,
 * — `RetryLabel` с `WAY_OUT`: сама она та же, и фокус на ней остаётся.
 */
export function RetryButton(props: {
  busy: boolean;
  onClick(): void;
  ref?: Ref<HTMLButtonElement>;
  /** Другое слово: «Обновить». */
  children?: ReactNode;
}) {
  const { ref, busy } = props;
  return (
    <button
      ref={ref}
      type="button"
      aria-busy={busy}
      className={cx(WAY_OUT, 'flex-none')}
      onClick={() => {
        if (!busy) props.onClick();
      }}
    >
      <RetryLabel busy={busy}>{props.children}</RetryLabel>
    </button>
  );
}
