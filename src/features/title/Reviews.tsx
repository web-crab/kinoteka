import { Link, useNavigate } from '@tanstack/react-router';
import { MessageSquareText, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { STAY, useClose } from '../../app/pages';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { usePageFocus } from '../../shared/lib/useFocusBack';
import {
  useAskReviews,
  useHasReviews,
  useReviews,
  type Review,
  type ReviewsTrouble,
} from '../../shared/reviews';
import { Button } from '../../shared/ui/Button';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';
import { CHIP } from '../../shared/ui/OutLink';
import { PlaceTitle } from '../catalog/PlaceTitle';
import { Sheet } from './Sheet';

/** «Рецензии» рядом с трейлером: Кинопоиск спрашивает нажатие, а не открытая панель. */
export function ReviewsButton(props: { media: Media; id: number }) {
  const navigate = useNavigate();
  const ask = useAskReviews(props.media, props.id);
  if (!useHasReviews()) return null;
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
        size={14}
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

/** Доли «за» и «против» вместо линии под шапкой; чисел на экране нет. */
function Balance(props: { good: number; bad: number }) {
  const { good, bad } = props;
  return (
    <div
      role="img"
      aria-label={`Положительных: ${good}, отрицательных: ${bad}`}
      className="balance absolute inset-x-0 -bottom-px flex h-[3px] gap-[3px]"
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

/** Длиннее этого, в знаках, рецензия показана началом: строк пять на компьютере. */
const LONG = 280;

function ReviewCard(props: { review: Review }) {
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
      // Фон — у тех, кто против, от края до края; остальных делит линия, а двух «против» — просвет.
      className={cx(
        'pt-5.5',
        long ? 'pb-2.5' : 'pb-5.5',
        tone === 'bad'
          ? '-mx-4 bg-[color-mix(in_srgb,var(--color-mauve-800)_72%,var(--color-mauve-950))] px-4 sm:-mx-6 sm:px-6 [[data-tone=bad]+&]:mt-1.5'
          : 'border-mauve-800 bg-mauve-950 outline-offset-4 [article:not([data-tone=bad])+&]:border-t',
      )}
    >
      {title && (
        <h3
          id={name}
          className="m-0 mb-2 text-base leading-snug font-semibold text-mauve-50 2xl:text-lg 2xl:leading-snug"
        >
          <Tone tone={tone} />
          {title}
        </h3>
      )}
      {/* Начало — сплошным текстом: пустые строки между абзацами съели бы половину. */}
      <p
        className={cx(
          'm-0 text-base leading-relaxed text-mauve-100 2xl:text-lg 2xl:leading-relaxed',
          long && !open ? 'line-clamp-5' : 'whitespace-pre-line',
        )}
      >
        {!title && <Tone tone={tone} id={name} />}
        {text}
      </p>
      {/* Пока рецензию читают, «Свернуть» стоит у нижнего края: уехав за экран, она уводила бы
          пульт на крестик. Во всю ширину, как и всё, на чём пульт останавливается: он берёт то,
          что ровно под ним, и узкая кнопка слева проигрывала рецензии ниже. */}
      {long && (
        <div
          className={cx(
            open &&
              'sticky bottom-0 mt-3 border-t border-mauve-700 bg-inherit pb-[env(safe-area-inset-bottom)]',
          )}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-describedby={name}
            onClick={() => {
              flushSync(() => setOpen(!open));
              // Сжалась — и возвращается на экран: читали её конец, начало осталось выше.
              if (open) ref.current?.scrollIntoView({ block: 'nearest' });
            }}
            className="-mx-2 h-11 w-[calc(100%+16px)] rounded-lg px-2 text-left text-sm font-semibold text-mauve-300 hover:text-mauve-50 2xl:text-base"
          >
            {open ? 'Свернуть' : 'Читать дальше'}
          </button>
        </div>
      )}
    </article>
  );
}

/** Что не вышло и что делать. Нажатой кнопки могло не стать, тогда фокус здесь. */
function TroubleText(props: { trouble: ReviewsTrouble }) {
  const { text, cure } = props.trouble;
  const ref = usePageFocus<HTMLParagraphElement>();
  return (
    <p
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="m-0 min-w-0 flex-1 text-base leading-snug text-mauve-200 outline-offset-4"
    >
      {text}
      {cure === 'tomorrow' && '. Завтра появятся снова'}
      {cure === 'key' && (
        <>
          .{' '}
          <Link
            to="/settings"
            className="rounded-sm font-medium whitespace-nowrap underline underline-offset-4 hover:text-mauve-50"
          >
            Открыть настройки
          </Link>
        </>
      )}
    </p>
  );
}

/**
 * Рецензии Кинопоиска, выезжают справа поверх страницы: шаг истории, как трейлер. Закрывают их
 * «Назад», Esc, крестик и щелчок мимо.
 */
export function ReviewsPanel(props: { media: Media; id: number }) {
  const { name, page, list, trouble, more, busy, ask } = useReviews(
    props.media,
    props.id,
  );
  const close = useClose();
  // Пульт начинает с «Закрыть». Когда рецензии уже есть, браузер выбрал бы саму прокрутку: она
  // длиннее экрана, — и стрелка вниз листала бы мимо кнопок.
  const cross = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => cross.current?.focus({ preventScroll: true }), []);
  // Панель открыли адресом: никто ничего не нажимал, и запрос ждёт нажатия здесь.
  const idle = !page && !busy && !trouble;
  return (
    <Sheet
      label="Рецензии"
      // Не `hidden`: фокус встаёт на «Закрыть», пока панель ещё за краем, и браузер прокрутил
      // бы к ней лист — вместо выезда рывок.
      className="justify-end! overflow-visible!"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {/* Шапка внутри прокрутки: фокус с открытия на «Закрыть», и иначе стрелки с пульта и
          клавиатуры до рецензий не доставали бы. */}
      <div className="side-panel h-full w-full scroll-pt-[calc(88px+env(safe-area-inset-top))] scroll-pb-6 overflow-y-auto bg-mauve-950 sm:max-w-[520px] sm:border-l sm:border-mauve-800 2xl:max-w-[620px]">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-mauve-800 bg-mauve-950 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <PlaceTitle name="Рецензии" className="mb-0!" />
            {/* На телефоне страницы фильма под панелью не видно. */}
            {name && (
              <p className="m-0 mt-1 truncate text-sm text-mauve-400 sm:hidden">
                {name}
              </p>
            )}
          </div>
          <button
            ref={cross}
            type="button"
            aria-label="Закрыть"
            onClick={close}
            className={ICON_BUTTON}
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
          {page && page.good + page.bad > 0 && (
            <Balance good={page.good} bad={page.bad} />
          )}
        </header>
        <div className="px-4 pb-[max(4px,env(safe-area-inset-bottom))] sm:px-6">
          <p
            role="status"
            className="m-0 text-base text-mauve-400 not-empty:py-5"
          >
            {!page
              ? busy && 'Спрашиваем Кинопоиск…'
              : list.length === 0 && 'Об этом на Кинопоиске пока не писали'}
          </p>
          {list.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
          {(trouble || more || idle) && (
            <div className="flex min-h-11 items-center gap-4 py-5">
              {trouble && <TroubleText trouble={trouble} />}
              {/* «Ещё» и «Повторить» — одна кнопка: фокус на ней остаётся. Новая она с каждой
                  страницей, и тогда фокус переходит на первую из пришедших. */}
              {(!trouble || trouble.cure === 'again') && (
                <Button
                  key={list.length}
                  variant="ghost"
                  className={trouble ? 'flex-none' : 'w-full'}
                  aria-busy={busy}
                  onClick={ask}
                >
                  {busy
                    ? 'Спрашиваем Кинопоиск…'
                    : trouble
                      ? 'Повторить'
                      : page
                        ? 'Ещё'
                        : 'Показать рецензии'}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
