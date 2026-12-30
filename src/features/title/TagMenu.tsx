import { Plus } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
import {
  addTag,
  allTags,
  commitMessage,
  findTag,
  tagNew,
  dropTag,
} from '../../shared/domain/catalog';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useFocusBack } from '../../shared/lib/useFocusBack';
import { tagLabel } from '../../shared/domain/filters';
import { TAP } from '../../shared/ui/buttonClass';
import { NewTag } from '../../shared/ui/NewTag';
import { LISTS_WIDTH } from './StatusRow';

/** Чип тега: у записи под статусами и в меню, одного размера. */
const CHIP = cx(
  TAP,
  'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[15px] font-medium whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform @min-[1400px]:h-11 @min-[1400px]:px-4 @min-[1400px]:text-lg',
);

/**
 * Ряд чипов под открытым меню компьютера не рисуется: длинный торчал бы из-под панели справа,
 * а Tab и пульт заходили бы под неё. Высоту он держит ту, с какой его накрыли (`auto` в
 * {@link ROW}): тег, поставленный в меню, не переносит ряд, и меню не прыгает под курсором.
 */
const COVERED = 'lg:[content-visibility:hidden]';
/** Свою высоту браузер запоминает, пока ряд виден, поэтому `auto` здесь всегда. */
const ROW = 'flex flex-wrap gap-1.5 [contain-intrinsic-height:auto_36px]';

/** Страница и левая колонка; уведомления и заставка меню не закрывают. */
const AROUND = 'main, header';

/**
 * Теги фильма: его чипы и «+ Тег». Чип — ссылка на список тега: все записи каталога с ним.
 * Фильма в каталоге нет — первый тег кладёт его туда без списка, последний снятый убирает.
 * «+ Тег» открывает меню: все теги каталога чипами, белые те, что стоят на записи, и «Новый
 * тег», тот же, что в колонке ({@link NewTag}).
 * Само поле при открытии меню фокус не берёт: на телевизоре выехала бы клавиатура.
 * Меню — не шаг истории: Esc, щелчок и Tab в другом месте закрывают только его,
 * «Назад» уводит со страницы вместе с меню.
 * На компьютере — поверх тегов записи, шириной с ряд списков ({@link StatusRow}), на
 * телефоне — панель у нижнего края экрана.
 */
export function TagMenu(props: {
  /** Запись каталога; у несохранённого фильма её нет. */
  mine: Item | undefined;
  /** Из чего её сделать, когда её нет. */
  base: Item;
}) {
  const { mine: item, base } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  // Куда уйдёт фокус, когда меню нарисуется: на чип тега или на «Новый тег» (null).
  const [aim, setAim] = useState<{ tag: string | null } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  // Меню только что открыто щелчком, и второй щелчок двойного ещё может прийти.
  const justOpened = useRef(false);
  const chips = useRef(new Map<string, HTMLButtonElement>());
  const mine = item?.tags ?? [];
  const tags = allTags(catalog);

  const put = (tag: string) =>
    services.catalog.change(
      item ? addTag(item.id, tag) : tagNew(base, tag, new Date().toISOString()),
      commitMessage.tag(true, tag, base.title),
    );
  const toggle = (tag: string) => {
    if (!mine.includes(tag)) put(tag);
    else {
      services.catalog.change(
        dropTag(base.id, tag),
        commitMessage.tag(false, tag, base.title),
      );
    }
  };
  // Имя, которое в каталоге есть в любом регистре, ставит тот тег; новый сперва создаётся.
  const submit = (name: string) => {
    const same = findTag(catalog, name);
    const tag = same ?? name;
    if (!mine.includes(tag)) put(tag);
    setAim({ tag });
  };
  const close = () => {
    setOpen(false);
    setAdding(false);
  };

  useEffect(() => {
    if (!aim) return;
    (aim.tag === null ? addRef.current : chips.current.get(aim.tag))?.focus();
  }, [aim]);

  // Щелчок или Tab в другом месте страницы или в левой колонке закрывает меню.
  useEffect(() => {
    if (!open) return;
    const outside = (target: EventTarget | null) =>
      target instanceof Node &&
      !rootRef.current?.contains(target) &&
      Boolean((target as Element).parentElement?.closest(AROUND));
    const onDown = (e: PointerEvent) => {
      if (outside(e.target)) close();
    };
    // Esc, где бы ни был фокус (он мог уйти на страницу): сперва поле, потом меню.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (adding) {
        setAdding(false);
        return;
      }
      close();
      plusRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  });

  // Меню закрылось, и фокус пропал (был в меню или на странице): назад на «+ Тег».
  useFocusBack(open, plusRef);

  // Меню открывается на первом чипе; без поля — его убирает `close`.
  const openMenu = () => {
    justOpened.current = true;
    setOpen(true);
    setAim({ tag: tags[0] ?? null });
  };

  return (
    <div
      ref={rootRef}
      className="relative w-full"
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (
          open &&
          to instanceof Element &&
          !e.currentTarget.contains(to) &&
          to.closest(AROUND)
        ) {
          close();
        }
      }}
    >
      <div className={cx(ROW, open && COVERED)}>
        {mine.map((tag) => (
          <Link
            key={tag}
            to="/tag/$tag"
            params={{ tag }}
            className={cx(
              CHIP,
              'bg-mauve-800 text-mauve-100 hover:bg-mauve-700',
            )}
          >
            {tagLabel(tag)}
          </Link>
        ))}
        <button
          ref={plusRef}
          type="button"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => (open ? close() : openMenu())}
          className={cx(
            CHIP,
            'bg-mauve-900 text-mauve-300 hover:bg-mauve-800 hover:text-mauve-50',
          )}
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
          Тег
        </button>
      </div>
      {open && (
        <div
          data-menu
          role="group"
          aria-label="Теги фильма"
          // Панель открывается поверх «+ Тег»: второй щелчок двойного достался бы чипу под
          // курсором и поменял тег.
          onClickCapture={(e) => {
            if (justOpened.current && e.detail > 1) e.stopPropagation();
            else justOpened.current = false;
          }}
          className={cx(
            LISTS_WIDTH,
            'fixed inset-x-0 bottom-0 z-30 flex max-h-[70vh] flex-col gap-3 rounded-t-[14px] bg-mauve-900 p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_16px_40px_rgb(0_0_0/0.6)] lg:absolute lg:inset-x-auto lg:top-0 lg:bottom-auto lg:left-0 lg:max-h-[390px] lg:rounded-[14px] lg:pb-3',
          )}
        >
          {/* Листаются только теги: «Новый тег» под ними всегда на виду. */}
          {tags.length > 0 && (
            // Телефон: поле нажатия последнего ряда (`TAP`) иначе прокручивало бы и короткий список.
            <div className="flex flex-wrap gap-1.5 overflow-y-auto overscroll-y-contain max-lg:-mb-1 max-lg:pb-1">
              {tags.map((tag) => {
                const on = mine.includes(tag);
                return (
                  <button
                    key={tag}
                    ref={(el) => {
                      if (el) chips.current.set(tag, el);
                      else chips.current.delete(tag);
                    }}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(tag)}
                    className={cx(
                      CHIP,
                      on
                        ? 'bg-mauve-100 text-mauve-950'
                        : 'bg-mauve-800 text-mauve-200 hover:bg-mauve-700 hover:text-mauve-50',
                    )}
                  >
                    {tagLabel(tag)}
                  </button>
                );
              })}
            </div>
          )}
          <NewTag
            adding={adding}
            onAdding={setAdding}
            onSubmit={submit}
            save="Добавить"
            buttonRef={addRef}
          />
        </div>
      )}
    </div>
  );
}
