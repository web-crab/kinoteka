import { Hash } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { TOP_OF } from '../domain/labels';
import { kindSearch } from '../domain/place';
import type { KindFilter } from '../domain/types';
import { cx } from '../lib/cx';
import { usePageFocus } from '../lib/useFocusBack';
import { isMissing, needsKey, type Trouble } from '../trouble';
import { EmptyScene, HomeLink } from './EmptyScene';
import { NoKey } from './NoKey';
import { GRID } from './grid';
import { CHIP, WAY_OUT } from './buttonClass';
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
  'flex min-w-0 flex-col gap-1.5 text-sm leading-snug text-mauve-200 lg:flex-row lg:flex-wrap lg:max-w-[38rem] lg:items-baseline lg:gap-x-5 lg:gap-y-1 lg:text-base tv:max-w-[52rem] tv:text-lg';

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
  if (needsKey(trouble)) {
    return <NoKey>Чтобы увидеть сведения, добавьте ключ в настройках.</NoKey>;
  }
  const missing = isMissing(trouble);
  const title = missing ? props.missing : 'Не загрузилось';
  const wayOut = missing ? (
    <HomeLink />
  ) : (
    <button
      ref={retry}
      type="button"
      className={WAY_OUT}
      onClick={props.onRetry}
    >
      Повторить
    </button>
  );
  if (props.picture) {
    return (
      <EmptyScene full="min-h-dvh" picture={props.picture} title={title}>
        {wayOut}
      </EmptyScene>
    );
  }
  return (
    <div className="flex flex-col items-start pt-1">
      <p className="m-0 mb-4 text-lg font-medium text-mauve-200 tv:text-[22px]">
        {title}
      </p>
      {wayOut}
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
 * «# 21 в топе фильмов», «#» коралловый; программа чтения с экрана слышит место. Ссылка: топ,
 * прокрученный к записи.
 */
export function TopPlate(props: { top: TopRef }) {
  const { place, kind, id } = props.top;
  // Чей топ: во «Всё» у той же записи место другое, и без слова числа спорили бы. На телефоне
  // слово не помещается: «в топе мультсериалов» шире колонки и ушло бы за край экрана.
  const where = `в топе ${TOP_OF[kind]}`;
  return (
    <Link
      to="/top"
      search={kindSearch(kind)}
      hash={`tmdb-${id}`}
      hashScrollIntoView={{ block: 'center' }}
      className={cx(CHIP, 'text-mauve-50! whitespace-nowrap tabular-nums')}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <Hash size="0.9em" strokeWidth={3} className="flex-none text-accent" />
        {place}{' '}
        <span className="text-mauve-200">
          <span className="sm:hidden">в топ-250</span>
          <span className="max-sm:hidden">{where}</span>
        </span>
      </span>
      <span className="sr-only">
        {place}-е место {where} IMDb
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
  /** Меняется, когда со страницы уходит кнопка («Повторить», «Следить»): её фокус берёт название. */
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
          'm-0 min-w-0 flex-1 break-words hyphens-auto outline-none [text-shadow:0_0_28px_rgb(0_0_0/0.6),0_1px_4px_rgb(0_0_0/0.45)]',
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
