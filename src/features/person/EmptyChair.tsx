/** Пустое режиссёрское кресло под прожектором: страница, на которой никого нет. */
export function EmptyChair() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 160"
      className="mb-6 h-40 w-50 fill-none stroke-mauve-400 lg:h-48 lg:w-60"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M91 0H109L166 148H34Z"
        stroke="none"
        className="fill-mauve-900"
      />
      <ellipse
        cx="100"
        cy="148"
        rx="66"
        ry="8"
        stroke="none"
        className="fill-mauve-800"
      />
      <path d="M74 62V108M126 62V108M66 92H80M120 92H134" />
      <path d="M75 113L125 146M125 113L75 146M68 146H82M118 146H132" />
      <rect
        x="71"
        y="60"
        width="58"
        height="17"
        rx="2"
        className="fill-mauve-700"
      />
      <rect
        x="71"
        y="106"
        width="58"
        height="7"
        rx="2"
        className="fill-mauve-700"
      />
    </svg>
  );
}
