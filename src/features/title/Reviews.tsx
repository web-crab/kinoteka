import { Link, useNavigate } from '@tanstack/react-router';
import {
  MessageSquareText,
  Minus,
  ThumbsDown,
  ThumbsUp,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useId, useState } from 'react';
import { STAY, useClose } from '../../app/pages';
import { plural } from '../../shared/domain/titleMeta';
import type { Media } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { usePageFocus } from '../../shared/lib/useFocusBack';
import {
  useHasReviews,
  useReviews,
  type Review,
  type ReviewsPage,
  type ReviewsTrouble,
} from '../../shared/reviews';
import { Button } from '../../shared/ui/Button';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';
import { EmptyState } from '../../shared/ui/EmptyState';
import { CHIP } from '../../shared/ui/OutLink';
import { Sheet } from './Sheet';

/** «Рецензии» рядом с трейлером. Кинопоиск спрашивает открытая панель, а не кнопка. */
export function ReviewsButton(props: { media: Media; id: number }) {
  const navigate = useNavigate();
  if (!useHasReviews()) return null;
  return (
    <button
      type="button"
      onClick={() =>
        void navigate({
          to: '/$media/$id/reviews',
          params: { media: props.media, id: props.id },
          search: true,
          ...STAY,
        })
      }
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

const TONES: Record<
  NonNullable<Review['tone']>,
  { name: string; icon: LucideIcon }
> = {
  good: { name: 'Хвалит', icon: ThumbsUp },
  bad: { name: 'Ругает', icon: ThumbsDown },
  even: { name: 'Нейтрально', icon: Minus },
};

/** Длиннее этого, в знаках, рецензия показана началом: строк восемь на компьютере. */
const LONG = 420;

function ReviewCard(props: { review: Review }) {
  const { tone, title, text, author, date, useful, votes } = props.review;
  const [open, setOpen] = useState(false);
  // Первая из новых встаёт на место «Ещё», на которой был фокус.
  const ref = usePageFocus<HTMLElement>();
  const name = useId();
  const mark = tone && TONES[tone];
  const long = text.length > LONG;
  return (
    <article
      ref={ref}
      // У короткой кнопки нет: без остановки на ней самой пульт терял бы место в списке.
      tabIndex={long ? -1 : 0}
      aria-labelledby={name}
      className="border-mauve-800 py-5 outline-offset-4 not-first:border-t"
    >
      <div className="flex items-center gap-1.5 text-sm font-medium text-mauve-400">
        {mark && (
          <>
            <mark.icon size={14} strokeWidth={2.2} aria-hidden="true" />
            <span className="text-mauve-200">{mark.name}</span>
          </>
        )}
        {votes > 0 && (
          <span className="ml-auto tabular-nums">
            Полезно: {useful} из {votes}
          </span>
        )}
      </div>
      {title && (
        <h3
          id={name}
          className="m-0 mt-2 text-base leading-snug font-semibold text-mauve-50 2xl:text-lg 2xl:leading-snug"
        >
          {title}
        </h3>
      )}
      {/* Начало — сплошным текстом: пустые строки между абзацами съели бы половину. */}
      <p
        className={cx(
          'm-0 mt-2 text-base leading-relaxed text-mauve-100 2xl:text-lg 2xl:leading-relaxed',
          long && !open ? 'line-clamp-8' : 'whitespace-pre-line',
        )}
      >
        {text}
      </p>
      {/* Пока рецензию читают, «Свернуть» стоит у нижнего края: уехав за экран, она уводила бы
          пульт на крестик. Во всю ширину, как и всё, на чём пульт останавливается: он берёт то,
          что ровно под ним, и узкая кнопка слева проигрывала рецензии ниже. */}
      {long && (
        <div
          className={cx(
            open &&
              'sticky bottom-0 mt-3 border-t border-mauve-800 bg-mauve-950 pb-[env(safe-area-inset-bottom)]',
          )}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-describedby={name}
            onClick={() => {
              // Начало рецензии возвращается на экран раньше, чем она сожмётся.
              if (open)
                ref.current?.firstElementChild?.scrollIntoView({
                  block: 'nearest',
                });
              setOpen(!open);
            }}
            className="-mx-2 h-11 w-[calc(100%+16px)] rounded-lg px-2 text-left text-sm font-semibold text-mauve-300 hover:text-mauve-50 2xl:text-base"
          >
            {open ? 'Свернуть' : 'Читать дальше'}
          </button>
        </div>
      )}
      <p
        id={title ? undefined : name}
        className={cx('m-0 text-sm text-mauve-400', long ? 'mt-1' : 'mt-2')}
      >
        {[author, date].filter(Boolean).join(', ')}
      </p>
    </article>
  );
}

/** «264 хвалят, 25 ругают, 30 нейтральных»; чего нет, о том ни слова. */
const summary = ({ good, bad, even }: ReviewsPage): string =>
  [
    good && plural(good, 'хвалит', 'хвалят', 'хвалят'),
    bad && plural(bad, 'ругает', 'ругают', 'ругают'),
    even && plural(even, 'нейтральная', 'нейтральные', 'нейтральных'),
  ]
    .filter(Boolean)
    .join(', ');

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
      <div className="side-panel h-full w-full scroll-pt-28 scroll-pb-6 overflow-y-auto bg-mauve-950 sm:max-w-[520px] sm:border-l sm:border-mauve-800 2xl:max-w-[620px]">
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b border-mauve-800 bg-mauve-950 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-xl leading-tight font-semibold text-mauve-50">
              Рецензии
              {page && page.total > 0 && (
                <span className="font-medium text-mauve-400 tabular-nums">
                  {' '}
                  {page.total}
                </span>
              )}
            </h2>
            {/* На телефоне страницы фильма под панелью не видно. */}
            {name && (
              <p className="m-0 mt-1 truncate text-sm text-mauve-200 sm:hidden">
                «{name}» на Кинопоиске
              </p>
            )}
            <p
              role="status"
              className="m-0 mt-1 min-h-5 text-sm text-mauve-400 tabular-nums"
            >
              {page
                ? page.total > 0 && (
                    <>
                      <span className="max-sm:hidden">Кинопоиск: </span>
                      {summary(page)}
                    </>
                  )
                : !trouble && 'Спрашиваем Кинопоиск…'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Закрыть"
            onClick={close}
            className={ICON_BUTTON}
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </header>
        <div className="px-4 pb-[max(4px,env(safe-area-inset-bottom))] sm:px-6">
          <div>
            {list.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
          {(trouble || more) && (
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
                      : 'Ещё'}
                </Button>
              )}
            </div>
          )}
          {page && !trouble && !more && list.length === 0 && (
            <EmptyState title="Рецензий нет">
              На Кинопоиске об этом пока не писали.
            </EmptyState>
          )}
        </div>
      </div>
    </Sheet>
  );
}
