import { useState } from 'react';
import { Button } from './Button';
import { SwapLabel } from './SwapLabel';

/** Первое нажатие спрашивает, второе делает; ушли с кнопки или Esc — вопрос забыт. */
export function ConfirmButton(props: {
  label: string;
  confirmLabel: string;
  onConfirm(): void;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      variant="danger"
      onBlur={() => setArmed(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setArmed(false);
      }}
      onClick={(e) => {
        // Safari нажатой кнопке фокуса не даёт, и уйти с неё было бы нельзя.
        e.currentTarget.focus();
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        props.onConfirm();
      }}
    >
      <SwapLabel other={props.confirmLabel} swapped={armed}>
        {props.label}
      </SwapLabel>
    </Button>
  );
}
