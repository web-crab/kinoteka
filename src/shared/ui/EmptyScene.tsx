import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { WAY_OUT } from './buttonClass';

/** Вместо всей страницы. На телефоне сверху шапка, снизу полоса списков: высота без них. */
export const WHOLE = 'min-h-[65dvh] lg:min-h-dvh';

/** Стрелка у выхода, который ведёт на другую страницу. */
export function WayArrow() {
  return (
    <ArrowRight
      size={18}
      strokeWidth={2.2}
      aria-hidden="true"
      className="text-mauve-400"
    />
  );
}

export function HomeLink() {
  return (
    <Link to="/" className={WAY_OUT}>
      На главную
      <WayArrow />
    </Link>
  );
}

/** Выход из пустого списка: в поиск. */
export function FindLink() {
  return (
    <Link to="/search" className={WAY_OUT}>
      Найти фильм
      <WayArrow />
    </Link>
  );
}

/**
 * Пустое место: рисунок под прожектором, под ним тихие слова и один выход. Слова не Unbounded:
 * крупный заголовок был для пользователя слишком жёстким (30.12.2026). `full` — вместо всей
 * страницы, по центру: класс её высоты; иначе — под шапкой списка.
 */
export function EmptyScene(props: {
  picture: ReactNode;
  title: string;
  /** Строка под заголовком: что здесь появится и от чего. */
  note?: ReactNode;
  full?: string;
  /** Выход: ссылка или кнопка (`WAY_OUT`). */
  children?: ReactNode;
}) {
  return (
    <div
      className={cx(
        'flex flex-col items-center px-4 text-center',
        props.full
          ? cx('justify-center py-8', props.full)
          : 'pt-6 pb-12 lg:pt-10',
      )}
    >
      {props.picture}
      <p
        className={cx(
          'text-lg font-medium text-balance text-mauve-200 tv:text-[22px]',
          props.note ? 'mb-1' : 'mb-4',
        )}
      >
        {props.title}
      </p>
      {props.note && (
        <p className="mb-4 max-w-[420px] text-balance text-mauve-400 tv:max-w-[520px] tv:text-xl">
          {props.note}
        </p>
      )}
      {props.children}
    </div>
  );
}

/** Луч и пятно света, общие у всех рисунков; предмет стоит на полу, y=147. */
function Spotlight(props: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 160"
      className="mb-6 h-40 w-50 flex-none fill-none stroke-mauve-400 lg:h-48 lg:w-60"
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

/** Режиссёрское кресло: нет человека. */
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

/** Чистая хлопушка: нет фильмов. */
export function BlankClapper() {
  return (
    <Spotlight>
      <rect
        x="66"
        y="96"
        width="68"
        height="51"
        rx="3"
        className="fill-mauve-700"
      />
      <path d="M66 110H134M80 96L74 110M98 96L92 110M116 96L110 110" />
      <g transform="rotate(-20 68 94)">
        <rect
          x="66"
          y="81"
          width="68"
          height="13"
          rx="2"
          className="fill-mauve-700"
        />
        <path d="M80 81L86 94M98 81L104 94M116 81L122 94" />
      </g>
    </Spotlight>
  );
}

/**
 * Бирка без надписи лежит на полу: нет тега или записей с ним. Не на шнурке: висящая
 * выглядела мрачно (решение пользователя 30.12.2026).
 */
export function BlankTag() {
  return (
    <Spotlight>
      <path
        d="M62 122L78 101A5 5 0 0 1 82 99H134A4 4 0 0 1 138 103V143A4 4 0 0 1 134 147H82A5 5 0 0 1 78 145L62 125A2.5 2.5 0 0 1 62 122Z"
        className="fill-mauve-700"
      />
      <circle cx="80" cy="123" r="4.5" className="fill-mauve-900" />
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
