import { Hash } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { kindSearch } from '../domain/place';
import type { KindFilter } from '../domain/types';
import { cx } from '../lib/cx';
import { focusLost, usePageFocus } from '../lib/useFocusBack';
import { isMissing, needsKey, type Trouble } from '../trouble';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { GRID } from './grid';
import { CHIP } from './buttonClass';
import { titleSize } from './titleSize';

/**
 * Колонки шапки фильма и человека — сетка карточек под ней: постер в первой колонке, шириной с карточку,
 * остальное рядом. Выше карточек под шапкой: над ними висит меню тегов, а вуаль открытой
 * записи — z-3.
 */
export const WINDOW_HEADER = `relative z-[4] ${GRID}`;

/**
 * Правая часть шапки. На компьютере это колонка рядом с постером, на телефоне её части
 * стоят прямо в сетке: название над постером, сведения рядом с ним, остальное под ним.
 */
export const WINDOW_SIDE =
  'contents lg:col-[2/-1] lg:flex lg:min-w-0 lg:flex-col';

/**
 * Строка сведений под названием: на компьютере куски в ряд, на телефоне столбиком. Не шире
 * тёмной части кадра: на светлом снегу слов не прочесть.
 */
export const WINDOW_FACTS =
  'flex min-w-0 flex-col gap-1.5 text-sm leading-snug text-mauve-200 lg:flex-row lg:flex-wrap lg:max-w-[38rem] lg:items-baseline lg:gap-x-5 lg:gap-y-1 lg:text-base @min-[1400px]:max-w-[52rem] @min-[1400px]:text-lg';

/** Место постера или фото, пока их нет. */
export function WindowBlank() {
  return (
    <span
      aria-hidden="true"
      className="col-start-1 block aspect-[2/3] self-start rounded-xl bg-mauve-900"
    />
  );
}

/**
 * Место сведений, пока TMDB не ответил: две полоски, у фильма и человека одни. Ширина слов у всех
 * разная, угадывать её незачем (решение пользователя 28.12.2026). `children` — сами слова,
 * невидимые: они держат высоту, чтобы рейтинг под ними не прыгал; сведениям в одну строку
 * достаётся одна полоска. Просвет между строками и полосками — `className`.
 */
export function FactsBlank(props: { className: string; children?: ReactNode }) {
  const { children } = props;
  return (
    <div
      data-testid="facts-skeleton"
      aria-hidden="true"
      className="relative w-full motion-safe:animate-pulse"
    >
      {children && (
        <div
          className={cx('invisible flex flex-col items-start', props.className)}
        >
          {children}
        </div>
      )}
      <div
        className={cx(
          'flex flex-col',
          props.className,
          Boolean(children) && 'absolute inset-0 overflow-hidden',
        )}
      >
        <span className="my-0.5 h-5 w-[300px] max-w-full flex-none rounded-md bg-mauve-800" />
        <span className="my-0.5 h-[15px] w-[240px] max-w-4/5 flex-none rounded-md bg-mauve-800 lg:h-[18px] @min-[1400px]:h-5" />
      </div>
    </div>
  );
}

/**
 * На месте сведений — почему их нет: нужен ключ TMDB или ответ не пришёл. Причину не называет:
 * служебное (решение пользователя 29.12.2026).
 */
export function WindowTrouble(props: {
  trouble: Trouble;
  busy: boolean;
  onRetry: () => void;
}) {
  const { trouble, busy } = props;
  return (
    <div className="w-full lg:mt-2">
      {needsKey(trouble) ? (
        <EmptyState title="Нужен ключ TMDB">
          Чтобы увидеть сведения, укажите ключ{' '}
          <Link to="/settings" className="text-mauve-100 underline">
            в настройках
          </Link>
        </EmptyState>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="m-0 text-base text-mauve-200">
            Сведения не загрузились
          </p>
          {/* Чего у TMDB нет, со второй попытки не появится. */}
          {!isMissing(trouble) && (
            <Button variant="ghost" aria-busy={busy} onClick={props.onRetry}>
              {busy ? 'Загружаем…' : 'Повторить'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Место в топ-250: своего типа или соседнего, если TMDB считает тип иначе. */
interface TopRef {
  place: number;
  kind: KindFilter;
  id: number;
}

/**
 * «# 21 в топ-250», «#» коралловый; программа чтения с экрана слышит место. Ссылка: топ,
 * прокрученный к записи.
 */
export function TopPlate(props: { top: TopRef }) {
  const { place, kind, id } = props.top;
  return (
    <Link
      to="/top"
      search={kindSearch(kind)}
      hash={`tmdb-${id}`}
      hashScrollIntoView={{ block: 'center' }}
      className={cx(CHIP, 'whitespace-nowrap tabular-nums')}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <Hash size="0.9em" strokeWidth={3} className="flex-none text-accent" />
        {place}{' '}
        <small className="text-[1em] font-medium text-mauve-300">
          в топ-250
        </small>
      </span>
      <span className="sr-only">{place}-е место в топ-250 IMDb</span>
    </Link>
  );
}

/**
 * Название в шапке фильма или имя человека: самое крупное на экране (`titleSize`), справа от него `end`. На
 * телефоне — строкой над постером, на компьютере — первым в колонке рядом с ним. Страницу
 * открыли карточкой — карточки на экране больше нет, и фокус берёт название: пульт начинает
 * отсюда. Это `h1`, разделы под ним — `h2`: на телефоне логотипа с его `h1` на странице нет.
 */
export function WindowTitle(props: {
  id: string;
  title: string;
  end?: ReactNode;
  /** Сведений нет: когда придут, «Повторить» исчезнет, и её фокус возьмёт название. */
  trouble?: boolean;
}) {
  const ref = usePageFocus<HTMLHeadingElement>();
  const { trouble = false } = props;
  const was = useRef(trouble);
  useEffect(() => {
    if (was.current && !trouble && focusLost()) {
      ref.current?.focus({ preventScroll: true });
    }
    was.current = trouble;
  }, [trouble, ref]);
  return (
    <div className="col-span-full mb-1.5 flex min-w-0 items-start gap-3 max-lg:order-first lg:mb-0 lg:gap-5">
      <h1
        ref={ref}
        id={props.id}
        tabIndex={-1}
        className={cx(
          // Длинное название заходит на чистый кадр: тень держит белые буквы на светлом небе.
          'm-0 min-w-0 flex-1 break-words hyphens-auto outline-none [text-shadow:0_0_28px_rgb(0_0_0/0.6),0_1px_4px_rgb(0_0_0/0.45)]',
          titleSize(props.title),
        )}
      >
        {props.title}
      </h1>
      {props.end && <div className="flex-none">{props.end}</div>}
    </div>
  );
}
