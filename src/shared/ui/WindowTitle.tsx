import { Hash } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { TOP_OF } from '../domain/labels';
import { kindSearch } from '../domain/place';
import type { KindFilter } from '../domain/types';
import { cx } from '../lib/cx';
import { usePageFocus } from '../lib/useFocusBack';
import type { Trouble } from '../trouble';
import { EmptyScene, HomeLink } from './EmptyScene';
import { GRID } from './grid';
import { TAP, WAY_OUT } from './buttonClass';
import { SwapLabel } from './SwapLabel';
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
 * Строка сведений под названием: на компьютере куски в ряд, на телефоне столбиком. Ширину
 * ставит страница.
 */
export const WINDOW_FACTS =
  'flex min-w-0 flex-col gap-1.5 text-sm leading-snug text-mauve-200 lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-5 lg:gap-y-1 lg:text-base tv:text-lg';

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
        <span className="my-0.5 h-5 w-[300px] max-w-full flex-none rounded-sm bg-mauve-800" />
        <span className="my-0.5 h-[15px] w-[240px] max-w-4/5 flex-none rounded-sm bg-mauve-800 lg:h-[18px] tv:h-5" />
      </div>
    </div>
  );
}

/**
 * На месте сведений или всей страницы — почему их нет: такого номера у TMDB нет или ответ не
 * пришёл. Причину сбоя не говорит, как и у рецензий: она видна в запросах браузера.
 */
export function WindowTrouble(props: {
  trouble: Trouble;
  /** Заголовок, когда такого номера нет. */
  missing: string;
  /** Заголовок, когда ответ не пришёл: «Фильм задерживается». */
  late: string;
  /** Рисунок над словами, когда они вместо всей страницы. */
  picture?: ReactNode;
}) {
  const { missing, busy, retry } = props.trouble;
  // Открыли страницу, а ответа нет: пульт начинает с кнопки.
  const button = usePageFocus<HTMLButtonElement>();
  const title = missing ? props.missing : props.late;
  const note = missing ? undefined : 'Проверьте интернет и попробуйте ещё раз';
  const wayOut = missing ? (
    <HomeLink />
  ) : (
    <button
      ref={button}
      type="button"
      className={WAY_OUT}
      aria-busy={busy}
      onClick={retry}
    >
      <SwapLabel other="Секунду…" swapped={busy}>
        Ещё раз
      </SwapLabel>
    </button>
  );
  if (props.picture) {
    return (
      <EmptyScene
        full="min-h-dvh"
        picture={props.picture}
        title={title}
        note={note}
      >
        {wayOut}
      </EmptyScene>
    );
  }
  return (
    <div className="flex flex-col items-start pt-1">
      <p
        className={cx(
          'text-lg font-medium text-mauve-200 tv:text-[22px]',
          note ? 'mb-1' : 'mb-4',
        )}
      >
        {title}
      </p>
      {note && <p className="mb-4 text-mauve-400 tv:text-xl">{note}</p>}
      {wayOut}
    </div>
  );
}

/** Число о фильме крупно, ссылкой: оценка IMDb и место в топе. */
export const BIG_NUMBER = `${TAP} group mr-2 inline-flex h-9 flex-none items-center text-2xl leading-none font-semibold whitespace-nowrap text-mauve-50 tabular-nums active:opacity-70 lg:text-[28px] tv:h-12 tv:text-4xl`;

/** Слово при таком числе: «IMDb», «топ-250». Под указателем светлеет, если число — ссылка. */
export const NUMBER_NOTE =
  'text-sm leading-none font-medium text-mauve-400 group-[[href]]:group-hover:text-mauve-200 tv:text-lg';

/** Место в топ-250: своего типа или соседнего, если TMDB считает тип иначе. */
interface TopRef {
  place: number;
  kind: KindFilter;
  id: number;
}

/**
 * «# 21 топ-250» рядом с оценкой и того же размера: два числа о фильме, кнопки — за ними (выбор
 * пользователя 30.12.2026). Чей топ, слышит программа чтения с экрана. Ссылка: топ, прокрученный
 * к записи.
 */
export function TopPlate(props: { top: TopRef }) {
  const { place, kind, id } = props.top;
  return (
    <Link
      to="/top"
      search={kindSearch(kind)}
      hash={`tmdb-${id}`}
      hashScrollIntoView={{ block: 'center' }}
      className={BIG_NUMBER}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <Hash
          size="0.8em"
          strokeWidth={2.6}
          className="flex-none text-accent"
        />
        <span>
          {place} <small className={NUMBER_NOTE}>топ-250</small>
        </span>
      </span>
      <span className="sr-only">
        {place}-е место в топе {TOP_OF[kind]} IMDb
      </span>
    </Link>
  );
}

/**
 * Название в шапке фильма или имя человека: самое крупное на экране (`titleSize`), справа от него `end`. На
 * телефоне — строкой над постером, на компьютере — первым в колонке рядом с ним. Страницу
 * открыли карточкой — карточки на экране больше нет, и фокус берёт название: пульт начинает
 * отсюда. Это `h1`, разделы под ним — `h2`: на телефоне логотипа с его `h1` на странице нет.
 * Открыли по ссылке, и название ещё не пришло — на его месте полоска в высоту строки.
 */
export function WindowTitle(props: {
  id: string;
  title: string | undefined;
  end?: ReactNode;
  /** Меняется, когда со страницы уходит кнопка («Ещё раз», «Следить»): её фокус берёт название. */
  stage: string | boolean;
}) {
  const { title } = props;
  const ref = usePageFocus<HTMLHeadingElement>(props.stage);
  return (
    <div className="col-span-full mb-1.5 flex min-w-0 items-start gap-3 max-lg:order-first lg:mb-0 lg:gap-5">
      <h1
        ref={ref}
        id={props.id}
        tabIndex={-1}
        className={cx(
          // Длинное название заходит на чистый кадр: тень держит белые буквы на светлом небе.
          'min-w-0 flex-1 break-words hyphens-auto outline-none [text-shadow:0_0_28px_rgb(0_0_0/0.6),0_1px_4px_rgb(0_0_0/0.45)]',
          titleSize(title ?? ''),
        )}
      >
        {title ?? (
          <>
            <span className="sr-only">Загружается</span>
            <span
              aria-hidden="true"
              className="my-[0.14em] block h-[0.8em] w-[7em] max-w-full rounded-sm bg-mauve-800 motion-safe:animate-pulse"
            />
          </>
        )}
      </h1>
      {props.end && <div className="flex-none">{props.end}</div>}
    </div>
  );
}
