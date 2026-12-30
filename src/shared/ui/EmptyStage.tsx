import type { ReactNode } from 'react';

/** Луч прожектора и пятно на полу: рисунок страницы, на которой ничего нет, стоит в нём. */
function Spotlight(props: { children: ReactNode }) {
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
      {props.children}
    </svg>
  );
}

/** Пустое режиссёрское кресло: человека нет. */
export function EmptyChair() {
  return (
    <Spotlight>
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
    </Spotlight>
  );
}

/** Чистая хлопушка: фильма или сериала нет. */
export function EmptyClapper() {
  return (
    <Spotlight>
      <rect
        x="66"
        y="96"
        width="68"
        height="50"
        rx="3"
        className="fill-mauve-800"
      />
      <rect
        x="66"
        y="84"
        width="68"
        height="12"
        rx="2"
        className="fill-mauve-700"
      />
      <path d="M80 84L74 96M97 84L91 96M114 84L108 96M131 84L125 96" />
      <g transform="rotate(-20 68 82)">
        <rect
          x="66"
          y="70"
          width="68"
          height="12"
          rx="2"
          className="fill-mauve-700"
        />
        <path d="M74 70L80 82M91 70L97 82M108 70L114 82M125 70L131 82" />
      </g>
      <path
        d="M76 112H124M76 129H94M106 129H124"
        className="stroke-mauve-600"
      />
    </Spotlight>
  );
}

/** Пустая бобина: страницы с таким адресом нет. */
export function EmptyReel() {
  return (
    <Spotlight>
      <circle cx="100" cy="111" r="35" className="fill-mauve-700" />
      {[0, 72, 144, 216, 288].map((turn) => (
        <circle
          key={turn}
          cx="100"
          cy="91"
          r="8.5"
          transform={`rotate(${turn} 100 111)`}
          className="fill-mauve-900"
        />
      ))}
      <circle cx="100" cy="111" r="4" className="fill-mauve-900" />
    </Spotlight>
  );
}
