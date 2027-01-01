import { useNavigate } from '@tanstack/react-router';
import { MessageSquareText, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import {
  memo,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import { flushSync } from 'react-dom';
import { STAY, useClose } from '../../app/pages';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { usePageFocus } from '../../shared/lib/useFocusBack';
import { useAskReviews, useReviews, type Review } from '../../shared/reviews';
import { buttonClass, CHIP, WAY_OUT } from '../../shared/ui/buttonClass';
import { FoldRow } from '../../shared/ui/FoldButton';
import { RetryLabel } from '../../shared/ui/RetryButton';
import { SwapLabel } from '../../shared/ui/SwapLabel';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { Sheet } from './Sheet';

/** «Рецензии» рядом с трейлером: Кинопоиск спрашивает нажатие, а не открытая панель. */
export function ReviewsButton(props: { media: Media; id: number }) {
  const navigate = useNavigate();
  const ask = useAskReviews(props.media, props.id);
  if (!ask) return null;
  return (
    <button
      type="button"
      onClick={() => {
        ask();
        void navigate({
          to: '/$media/$id/reviews',
          params: { media: props.media, id: props.id },
          search: true,
          ...STAY,
        });
      }}
      className={CHIP}
    >
      <MessageSquareText
        size="1em"
        strokeWidth={2.2}
        aria-hidden="true"
        className="flex-none text-mauve-400"
      />
      Рецензии
    </button>
  );
}

/** Палец вверх или вниз: у заголовка, а без него — у текста. */
function Tone(props: { tone: Review['tone']; id?: string }) {
  if (!props.tone) return null;
  const good = props.tone === 'good';
  const Icon = good ? ThumbsUp : ThumbsDown;
  return (
    <Icon
      id={props.id}
      size="1em"
      strokeWidth={2.2}
      role="img"
      aria-label={good ? 'Положительно' : 'Отрицательно'}
      className={cx(
        'mr-2 inline-block align-[-0.125em]',
        good ? 'text-emerald-500' : 'text-red-400',
      )}
    />
  );
}

/**
 * Доли «за» и «против» вместо линии под шапкой; чисел на экране нет. Стоит и до ответа, сжатая:
 * проступает сверху вниз, только если ответа ждали, а у открытой снова панели видна сразу.
 */
function Balance(props: { good: number; bad: number }) {
  const { good, bad } = props;
  const none = good + bad === 0;
  return (
    <div
      role="img"
      aria-hidden={none}
      aria-label={`Положительных: ${good}, отрицательных: ${bad}`}
      className={cx(
        'absolute inset-x-0 -bottom-px flex h-[3px] origin-top gap-[3px] motion-safe:duration-300 motion-safe:transition-transform',
        none && 'scale-y-0',
      )}
    >
      {/* И одна из тысячи видна. */}
      {good > 0 && (
        <span className="min-w-2 bg-emerald-500" style={{ flexGrow: good }} />
      )}
      {bad > 0 && (
        <span className="min-w-2 bg-red-400" style={{ flexGrow: bad }} />
      )}
    </div>
  );
}

/**
 * Длиннее этого, в знаках, рецензия показана началом. Пять строк на компьютере — до 350 знаков,
 * и «Дальше» всегда открывает хотя бы строку.
 */
const LONG = 400;

/** Под `memo`: «Ещё» рисует только новые, а прежних к тому времени десятки. */
const ReviewCard = memo(function ReviewCard(props: { review: Review }) {
  const { tone, title, text } = props.review;
  const [open, setOpen] = useState(false);
  // Первая из новых встаёт на место «Ещё», на которой был фокус.
  const ref = usePageFocus<HTMLElement>();
  const name = useId();
  const long = text.length > LONG;
  return (
    <article
      ref={ref}
      // У короткой кнопки нет: без остановки на ней самой пульт терял бы место в списке.
      tabIndex={long ? -1 : 0}
      aria-labelledby={name}
      data-tone={tone}
      // От края до края у всех: кольцо фокуса — внутри края и соседей не задевает.
      className={cx(
        '-mx-4 px-4 sm:-mx-6 sm:px-6 2xl:text-lg tv:text-xl',
        // Смесь, а не прозрачность: этот же фон под «Свернуть», и текст сквозь него не виден.
        tone === 'bad'
          ? 'bg-[color-mix(in_srgb,var(--color-mauve-900)_80%,var(--color-mauve-950))] [[data-tone=bad]+&]:mt-1.5'
          : 'bg-mauve-950',
      )}
    >
      {/* Двух «против» делит просвет, остальных, если не разделил фон, — линия. */}
      <div
        className={cx(
          'border-mauve-800 bg-inherit pt-5.5 [article:not([data-tone=bad])+article:not([data-tone=bad])>&]:border-t',
          long ? 'pb-2.5' : 'pb-5.5',
        )}
      >
        {title && (
          <h3
            id={name}
            className="mb-2 leading-snug font-semibold text-balance text-mauve-50"
          >
            <Tone tone={tone} />
            {title}
          </h3>
        )}
        {/* Начало — сплошным текстом: просветы между абзацами съели бы половину. */}
        <div
          // Ни заголовка, ни тона — рецензию называет сам текст.
          id={title || tone ? undefined : name}
          className={cx(
            // Полстроки между абзацами: целая пустая рвала текст на куски.
            'space-y-3 leading-relaxed',
            long && !open && 'line-clamp-5',
          )}
        >
          {(long && !open ? [text] : text.split(/\n+/)).map((part, i) => (
            <p key={i}>
              {i === 0 && !title && <Tone tone={tone} id={name} />}
              {part}
            </p>
          ))}
        </div>
        {/* Пока рецензию читают, «Свернуть» стоит у нижнего края: уехав за экран, она уводила бы
          пульт на крестик. */}
        {long && (
          <div
            className={cx(
              open &&
                'sticky bottom-0 mt-3 border-t border-mauve-700 bg-inherit pb-[env(safe-area-inset-bottom)]',
            )}
          >
            <FoldRow
              open={open}
              describedBy={name}
              onClick={() => {
                flushSync(() => setOpen(!open));
                // Сжалась — и возвращается на экран: читали её конец, начало осталось выше.
                if (open) ref.current?.scrollIntoView({ block: 'nearest' });
              }}
            />
          </div>
        )}
      </div>
    </article>
  );
});

/** «Ещё» и «Ещё раз». Нажатой могло не стать, пока ждали ответа: новая берёт её фокус. */
function AskButton(props: ComponentProps<'button'>) {
  const ref = usePageFocus<HTMLButtonElement>();
  return <button ref={ref} type="button" {...props} />;
}

/**
 * Рецензии Кинопоиска, выезжают справа поверх страницы: шаг истории, как трейлер. Закрывают их
 * «Назад», Esc, крестик и щелчок мимо.
 */
export function ReviewsPanel(props: { media: Media; id: number }) {
  const { name, page, list, failed, more, busy, ask } = useReviews(
    props.media,
    props.id,
  );
  const close = useClose();
  // Пульт начинает с «Закрыть». Когда рецензии уже есть, браузер выбрал бы саму прокрутку: она
  // длиннее экрана, — и стрелка вниз листала бы мимо кнопок.
  const cross = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => cross.current?.focus({ preventScroll: true }), []);
  // Панель открыли адресом: никто ничего не нажимал, и запрос ждёт нажатия здесь.
  const idle = !page && !busy && !failed;
  return (
    <Sheet
      label="Рецензии"
      // Не `hidden`: фокус встаёт на «Закрыть», пока панель ещё за краем, и браузер прокрутил
      // бы к ней лист — вместо выезда рывок.
      className="justify-end overflow-visible motion-safe:backdrop:duration-420 motion-safe:backdrop:transition-opacity backdrop:starting:opacity-0"
    >
      {/* Щелчок мимо ловит слой под панелью, а не сам лист: выделение, начатое в тексте и
          отпущенное за краем, браузер отдаёт листу. Второй щелчок двойного по «Рецензии»
          приходится сюда же. */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        onClick={(e) => {
          if (e.detail < 2) close();
        }}
      />
      {/* `overscroll`: на Android потянуть вниз у самого верха — перезагрузить страницу, и
          рецензии пришлось бы открывать заново. */}
      {/* Выезжает из-за края. Кривая трогается мягко: с прежней, резкой, первый кадр проходил
          треть пути — рывок. */}
      {/* Ширина — чтобы в строке было около 60 знаков при всех трёх кеглях. */}
      {/* Шапка внутри прокрутки: фокус с открытия на «Закрыть», и иначе стрелки с пульта и
          клавиатуры до рецензий не доставали бы. */}
      <div className="relative h-full w-full scroll-pt-[calc(88px+env(safe-area-inset-top))] scroll-pb-6 overflow-y-auto overscroll-y-contain bg-mauve-950 pr-[env(safe-area-inset-right)] break-words motion-safe:duration-420 ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:transition-transform sm:max-w-[600px] sm:border-l sm:border-mauve-800 2xl:max-w-[660px] tv:max-w-[732px] starting:translate-x-full">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-mauve-800 bg-mauve-950 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 sm:px-6">
          <div className="flex-1">
            {/* Число тише, чем у списков: оно не про свой каталог. При крупном шрифте
                телефона оно уходит под слово, а слово не шире экрана: иначе рвалось посередине. */}
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <PlaceTitle
                name="Рецензии"
                className="mb-0! text-[min(1.5rem,9vw)]!"
              />
              {page && page.total > 0 && (
                <span className="leading-none font-medium text-mauve-400">
                  {page.total}
                </span>
              )}
            </div>
            {/* На телефоне страницы фильма под панелью не видно. */}
            {name && (
              <p className="mt-1 truncate text-sm text-mauve-400 sm:hidden">
                {name}
              </p>
            )}
          </div>
          <button
            ref={cross}
            type="button"
            aria-label="Закрыть"
            onClick={close}
            className="-mr-2.5 grid size-11 flex-none place-items-center rounded-xl text-mauve-200 hover:bg-mauve-800/60 hover:text-mauve-50 active:scale-[0.94] motion-safe:transition-transform tv:size-12"
          >
            <X size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
          <Balance good={page?.good ?? 0} bad={page?.bad ?? 0} />
        </header>
        <div className="px-4 pb-[max(4px,env(safe-area-inset-bottom))] sm:px-6">
          <p role="status" className="text-mauve-400 not-empty:py-5">
            {!page
              ? busy && !failed && 'Секунду…'
              : list.length === 0 && 'Об этом на Кинопоиске пока не писали'}
          </p>
          {list.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
          {(failed || more || idle) && (
            // Высота — с «Ещё», как в `MoreButton`.
            <div className="flex min-h-21 items-center gap-4 py-5 tv:min-h-24">
              {/* Почему — не говорим: служебное. */}
              {failed && (
                <p
                  role="alert"
                  className="flex-1 leading-snug text-mauve-200 tv:text-xl"
                >
                  Рецензии задерживаются
                </p>
              )}
              {/* «Ещё» и «Ещё раз» — одна кнопка: фокус на ней остаётся. Новая она с каждой
                  страницей, и тогда фокус переходит на первую из пришедших. */}
              <AskButton
                key={list.length}
                className={
                  failed
                    ? cx(WAY_OUT, 'flex-none')
                    : buttonClass('ghost', 'w-full')
                }
                aria-busy={busy}
                onClick={ask}
              >
                {failed ? (
                  <RetryLabel busy={busy} />
                ) : (
                  <SwapLabel other="Секунду…" swapped={busy}>
                    {page ? 'Ещё' : 'Показать рецензии'}
                  </SwapLabel>
                )}
              </AskButton>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
