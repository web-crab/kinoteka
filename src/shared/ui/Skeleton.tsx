const WIDTHS = ['92%', '78%', '64%', '86%', '70%'];

/** Grey bars while something loads; hidden from screen readers. */
export function Skeleton(props: { lines?: number; testId?: string }) {
  return (
    <div
      data-testid={props.testId}
      aria-hidden="true"
      className="mt-[18px] flex flex-col gap-2.5"
    >
      {Array.from({ length: props.lines ?? 3 }, (_, i) => (
        <span
          key={i}
          className="block h-4 rounded-md bg-indigo-900 motion-safe:animate-pulse"
          style={{ width: WIDTHS[i % WIDTHS.length] }}
        />
      ))}
    </div>
  );
}
