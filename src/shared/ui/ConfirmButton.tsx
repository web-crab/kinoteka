import { useState } from 'react';
import { Button } from './Button';

/** The first click asks, the second one acts; leaving the button forgets the question. */
export function ConfirmButton(props: {
  label: string;
  confirmLabel: string;
  onConfirm(): void;
  variant?: 'ghost' | 'danger';
}) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      variant={props.variant ?? 'danger'}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        props.onConfirm();
      }}
    >
      {armed ? props.confirmLabel : props.label}
    </Button>
  );
}
