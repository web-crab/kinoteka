import { useId, type ComponentProps } from 'react';

/** Поле с подписью и, если нужна, подсказкой под ним. */
export function Field({
  label,
  hint,
  ...input
}: ComponentProps<'input'> & { label: string; hint?: string }) {
  const hintId = useId();
  return (
    <>
      <label className="mt-3.5 block text-sm font-medium tv:text-lg">
        {label}
        <input
          aria-describedby={hint ? hintId : undefined}
          className="mt-1.5 block h-11 w-full rounded-xl border border-mauve-800 bg-mauve-950 px-3 text-base font-normal tv:h-14 tv:px-4 tv:text-xl"
          {...input}
        />
      </label>
      {hint && (
        <p
          id={hintId}
          className="m-0 mt-1 text-[13px] text-mauve-400 tv:text-base"
        >
          {hint}
        </p>
      )}
    </>
  );
}
