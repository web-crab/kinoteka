import { Check, Plus } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
import { useOpen } from '../../app/overlay';
import {
  addTag,
  allTags,
  cleanTag,
  commitMessage,
  findTag,
  toggleTag,
} from '../../shared/domain/catalog';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useFocusBack } from '../../shared/lib/useFocusBack';
import { tagLabel } from '../../shared/domain/filters';
import { TagNameField } from '../../shared/ui/TagNameField';

/** Чип тега: у записи под статусами и в меню, одного размера; 40 px, как поле и корзина. */
const CHIP =
  'inline-flex h-10 items-center gap-1.5 rounded-full text-[15px] font-medium whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform';

/** Чип со значком слева: слева поле уже, чтобы слово стояло посередине. */
const MARKED = 'pr-4 pl-3';

/**
 * Теги сохранённой записи: её чипы и «+ Тег». Чип — ссылка на список тега: все записи
 * каталога с ним, шаг каталога над окном. «+ Тег» открывает меню: все теги каталога чипами,
 * с галочкой те, что стоят на записи, «Новый тег», на месте которого встаёт поле такой же
 * формы и ширины, и «Изменить…» — лист тегов над окном. Второе нажатие «+ Тег» закрывает. Само поле фокус не берёт: на телевизоре выехала бы клавиатура.
 * Меню — не шаг истории: Esc, щелчок и Tab в другом месте окна закрывают только его,
 * «Назад» уводит из окна вместе с меню.
 * На компьютере — под кнопкой, 400 px, на телефоне — панель у нижнего края экрана.
 */
export function TagMenu(props: { item: Item }) {
  const { item } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const openSheet = useOpen();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  // Куда уйдёт фокус, когда меню нарисуется: на чип тега или на «Новый тег» (null).
  const [aim, setAim] = useState<{ tag: string | null } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const chips = useRef(new Map<string, HTMLButtonElement>());
  const mine = item.tags ?? [];
  const tags = allTags(catalog);
  const name = cleanTag(draft);

  const toggle = (tag: string) => {
    const on = !mine.includes(tag);
    services.catalog.change(
      toggleTag(item.id, tag, on),
      commitMessage.tag(on, tag, item.title),
    );
  };
  // Имя, которое в каталоге есть в любом регистре, ставит тот тег; новый сперва создаётся.
  const submit = () => {
    if (!name) return;
    const same = findTag(catalog, name);
    if (!same) {
      services.catalog.change(
        addTag(item.id, name),
        commitMessage.tag(true, name, item.title),
      );
    } else if (!mine.includes(same)) toggle(same);
    setAdding(false);
    setDraft('');
    setAim({ tag: same ?? name });
  };
  const stopAdding = () => {
    setAdding(false);
    setDraft('');
    setAim({ tag: null });
  };
  const close = () => {
    setOpen(false);
    setAdding(false);
    setDraft('');
  };

  useEffect(() => {
    if (!aim) return;
    (aim.tag === null ? addRef.current : chips.current.get(aim.tag))?.focus();
  }, [aim]);

  // Щелчок или Tab в другом месте окна закрывает меню. Не левая колонка: её щелчок сам
  // закрывает окно вместе с меню.
  useEffect(() => {
    if (!open) return;
    const outside = (target: EventTarget | null) =>
      target instanceof Node &&
      !rootRef.current?.contains(target) &&
      Boolean((target as Element).parentElement?.closest('[data-window]'));
    const onDown = (e: PointerEvent) => {
      if (outside(e.target)) close();
    };
    // Esc, где бы ни был фокус (он мог уйти на страницу): сперва поле, потом меню, окно —
    // никогда.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (adding) {
        stopAdding();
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

  // Каждый раз меню открывается на первом чипе и без поля.
  const openMenu = () => {
    setAdding(false);
    setDraft('');
    setOpen(true);
    setAim({ tag: tags[0] ?? null });
  };

  return (
    <div
      ref={rootRef}
      className="relative flex flex-wrap gap-1.5"
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (
          open &&
          to instanceof Element &&
          !e.currentTarget.contains(to) &&
          to.closest('[data-window]')
        ) {
          close();
        }
      }}
    >
      {mine.map((tag) => (
        <Link
          key={tag}
          to="/"
          search={{ tag: [tag] }}
          className={cx(
            CHIP,
            'bg-mauve-800 px-4 text-mauve-100 hover:bg-mauve-700',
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
          MARKED,
          'bg-mauve-900 text-mauve-300 hover:bg-mauve-800 hover:text-mauve-50 aria-expanded:bg-mauve-800 aria-expanded:text-mauve-50',
        )}
      >
        <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
        Тег
      </button>
      {open && (
        <div
          data-menu
          role="group"
          aria-label="Теги фильма"
          className="fixed inset-x-0 bottom-0 z-30 flex max-h-[70vh] flex-col gap-3 rounded-t-[14px] bg-mauve-900 p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_16px_40px_rgb(0_0_0/0.6)] lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:left-0 lg:mt-1.5 lg:max-h-[390px] lg:w-[400px] lg:rounded-[14px] lg:pb-3"
        >
          {/* Листаются только теги: «Новый тег» под ними всегда на виду. */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 overflow-y-auto overscroll-y-contain">
              {tags.map((tag) => {
                const on = mine.includes(tag);
                const Mark = on ? Check : Plus;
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
                    // Рамка фокуса внутри: снаружи её срезал бы край прокрутки.
                    className={cx(
                      CHIP,
                      MARKED,
                      'focus-visible:-outline-offset-2',
                      on
                        ? 'bg-mauve-700 text-mauve-50'
                        : 'bg-mauve-800/60 text-mauve-300 hover:bg-mauve-800 hover:text-mauve-50',
                    )}
                  >
                    {/* Плюс и галочка одной ширины: нажатый чип не сдвигает соседей. */}
                    <Mark
                      size={16}
                      strokeWidth={2.2}
                      aria-hidden="true"
                      className={cx('flex-none', !on && 'text-mauve-500')}
                    />
                    {tagLabel(tag)}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex flex-none items-center gap-1.5">
            {adding ? (
              <form
                className="flex-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <TagNameField
                  value={draft}
                  onChange={setDraft}
                  save="Добавить"
                  panel
                  round
                  ready={Boolean(name)}
                />
              </form>
            ) : (
              <button
                ref={addRef}
                type="button"
                onClick={() => setAdding(true)}
                className="flex h-10 flex-1 items-center justify-between gap-2 rounded-full border border-dashed border-mauve-700 px-[15px] text-[15px] font-medium whitespace-nowrap text-mauve-400 hover:border-mauve-500 hover:text-mauve-100 active:scale-[0.97] motion-safe:transition-transform"
              >
                Новый тег
                <Plus
                  size={18}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className="flex-none"
                />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                close();
                openSheet({ to: '/tags' });
              }}
              className="inline-flex h-10 flex-none items-center rounded-full px-3 text-[15px] font-medium whitespace-nowrap text-mauve-400 hover:bg-mauve-800 hover:text-mauve-100"
            >
              Изменить…
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
