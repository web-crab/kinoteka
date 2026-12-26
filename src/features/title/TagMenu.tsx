import { Plus } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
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

/** Чип тега: у записи под статусами и в меню, одного размера. */
const CHIP =
  'inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform';

/**
 * Под открытым меню компьютера: длинный ряд чипов торчал бы из-под панели справа, а Tab и
 * пульт заходили бы под неё.
 */
const COVERED = 'lg:invisible';

/**
 * Теги сохранённой записи: её чипы и «+ Тег». Чип — ссылка на список тега: все записи
 * каталога с ним, шаг каталога над окном. «+ Тег» открывает меню: все теги каталога чипами,
 * белые те, что стоят на записи, и «Новый тег» — кнопка, нарисованная полем: нажатая, она
 * уступает место настоящему полю, и ничего не двигается. Само поле при открытии меню фокус
 * не берёт: на телевизоре выехала бы клавиатура.
 * Меню — не шаг истории: Esc, щелчок и Tab в другом месте окна закрывают только его,
 * «Назад» уводит из окна вместе с меню.
 * На компьютере — поверх тегов записи, шириной с ряд списков ({@link StatusRow}), на
 * телефоне — панель у нижнего края экрана.
 */
export function TagMenu(props: { item: Item }) {
  const { item } = props;
  const services = useServices();
  const { catalog } = useCatalog();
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
    if (open) return;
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
            'bg-mauve-800 text-mauve-100 hover:bg-mauve-700',
            open && COVERED,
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
          'bg-mauve-900 pl-3 text-mauve-300 hover:bg-mauve-800 hover:text-mauve-50',
          open && COVERED,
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
          className="fixed inset-x-0 bottom-0 z-30 flex max-h-[70vh] flex-col gap-3 rounded-t-[14px] bg-mauve-900 p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_16px_40px_rgb(0_0_0/0.6)] lg:absolute lg:inset-x-auto lg:top-0 lg:bottom-auto lg:left-0 lg:max-h-[390px] lg:w-[440px] lg:rounded-[14px] lg:pb-3"
        >
          {/* Листаются только теги: «Новый тег» под ними всегда на виду. */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 overflow-y-auto overscroll-y-contain">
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
                    // Рамка фокуса внутри: снаружи её срезал бы край прокрутки.
                    className={cx(
                      CHIP,
                      'focus-visible:-outline-offset-2',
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
          {adding ? (
            <form
              className="flex-none"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <TagNameField
                value={draft}
                onChange={setDraft}
                save="Добавить"
                placeholder="Новый тег"
                panel
                ready={Boolean(name)}
              />
            </form>
          ) : (
            // Размеры и цвета — поля и его кнопки (`TagNameField`): при подмене меняются
            // только плюс на галочку и появляется курсор.
            <button
              ref={addRef}
              type="button"
              onClick={() => setAdding(true)}
              className="group flex h-10 flex-none cursor-text items-center justify-between rounded-lg bg-mauve-950 pr-1 pl-3 text-base font-medium text-mauve-400 hover:text-mauve-200 lg:text-[15px]"
            >
              Новый тег
              <span className="grid size-8 place-items-center rounded-md bg-mauve-800 text-mauve-400 group-hover:text-mauve-200">
                <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
