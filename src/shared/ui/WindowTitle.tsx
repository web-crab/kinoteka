import { ArrowRight, Hash } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { kindSearch } from '../domain/place';
import type { KindFilter } from '../domain/types';
import { cx } from '../lib/cx';
import { usePageFocus } from '../lib/useFocusBack';
import { isMissing, type Trouble } from '../trouble';
import { EmptyState } from './EmptyState';
import { GRID } from './grid';
import { CHIP } from './OutLink';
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

/** Выход со страницы, которой нет: ссылка или «Повторить», 40 px. */
const WAY_OUT =
  'inline-flex h-10 items-center gap-2 rounded-xl bg-mauve-800/90 px-4 font-semibold text-mauve-100 no-underline hover:bg-mauve-700 active:scale-[0.98] motion-safe:transition-transform';

/**
 * На месте сведений или всей страницы — почему их нет: нужен ключ TMDB, такого номера у TMDB нет
 * или ответ не пришёл. Причину сбоя не говорит, как и у рецензий: она видна в запросах браузера.
 */
export function WindowTrouble(props: {
  trouble: Trouble;
  /** Заголовок, когда такого номера нет. */
  missing: string;
  /** Рисунок над словами, когда они вместо всей страницы. */
  picture?: ReactNode;
  onRetry(): void;
}) {
  const { trouble } = props;
  // Снова не вышло: кнопка новая, и пульт остаётся на ней.
  const retry = usePageFocus<HTMLButtonElement>();
  if (trouble === 'noKey') {
    return (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы увидеть сведения, добавьте ключ в настройках.
      </EmptyState>
    );
  }
  const missing = isMissing(trouble);
  return (
    <div
      className={cx(
        'flex flex-col',
        props.picture
          ? 'min-h-dvh items-center justify-center px-4 py-8 text-center'
          : 'items-start pt-1',
      )}
    >
      {props.picture}
      <p className="m-0 mb-4 text-lg font-medium text-mauve-200">
        {missing ? props.missing : 'Не загрузилось'}
      </p>
      {missing ? (
        <Link to="/" className={WAY_OUT}>
          На главную
          <ArrowRight
            size={18}
            strokeWidth={2.2}
            aria-hidden="true"
            className="text-mauve-400"
          />
        </Link>
      ) : (
        <button
          ref={retry}
          type="button"
          className={WAY_OUT}
          onClick={props.onRetry}
        >
          Повторить
        </button>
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
        <small className="text-sm font-medium text-mauve-300">в топ-250</small>
      </span>
      <span className="sr-only">{place}-е место в топ-250 IMDb</span>
    </Link>
  );
}

/**
 * Название в шапке фильма или имя человека: самое крупное на экране (`titleSize`), справа от него `end`. На
 * телефоне — строкой над постером, на компьютере — первым в колонке рядом с ним. Страницу
 * открыли карточкой — карточки на экране больше нет, и фокус берёт название: пульт начинает
 * отсюда.
 */
export function WindowTitle(props: {
  id: string;
  title: string;
  end?: ReactNode;
}) {
  const ref = usePageFocus<HTMLHeadingElement>();
  return (
    <div className="col-span-full mb-1.5 flex min-w-0 items-start gap-3 max-lg:order-first lg:mb-0 lg:gap-5">
      <h2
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
      </h2>
      {props.end && <div className="flex-none">{props.end}</div>}
    </div>
  );
}
