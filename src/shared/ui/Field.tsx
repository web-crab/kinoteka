import { useId, type ComponentProps } from 'react';

/** A labelled text field with an optional hint under it. */
export function Field({
  label,
  hint,
  ...input
}: ComponentProps<'input'> & { label: string; hint?: string }) {
  const hintId = useId();
  return (
    <>
      <label className="mt-3.5 block text-sm font-semibold">
        {label}
        <input
          aria-describedby={hint ? hintId : undefined}
          className="mt-1.5 block h-[46px] w-full rounded-xl border border-indigo-900 bg-gray-950 px-3 text-base font-normal"
          {...input}
        />
      </label>
      {hint && (
        <p id={hintId} className="m-0 mt-1 text-[13px] text-violet-300">
          {hint}
        </p>
      )}
    </>
  );
}
