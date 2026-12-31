import { useId, type ComponentProps, type ReactNode } from 'react';
import { cx } from '../lib/cx';

/** Поле с подписью; под ним, если есть, подсказка, а над ней — что с введённым не так. */
export function Field({
  label,
  hint,
  error,
  ...input
}: ComponentProps<'input'> & {
  label: string;
  hint?: ReactNode;
  error?: string;
}) {
  const id = useId();
  return (
    <>
      <label className="mt-4 block text-sm font-medium tv:text-lg">
        {label}
        <input
          aria-describedby={
            cx(error && `${id}error`, Boolean(hint) && `${id}hint`) || undefined
          }
          aria-invalid={error ? true : undefined}
          className="mt-1.5 block h-11 w-full rounded-xl border border-mauve-800 bg-mauve-950 px-3 text-base font-normal aria-invalid:border-red-400 tv:h-14 tv:px-4 tv:text-xl"
          {...input}
        />
      </label>
      {error && (
        <p
          id={`${id}error`}
          role="alert"
          className="mt-1 text-[13px] text-red-400 tv:text-base"
        >
          {error}
        </p>
      )}
      {hint && (
        <p
          id={`${id}hint`}
          className="mt-1 text-[13px] text-mauve-400 tv:text-base"
        >
          {hint}
        </p>
      )}
    </>
  );
}
