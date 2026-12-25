import { Plus } from 'lucide-react';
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
import { tagLabel } from '../../shared/domain/filters';

/** Чип тега: у записи под статусами и в меню, одного размера. */
const CHIP =
  'inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm font-medium whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform';

/**
 * Теги сохранённой записи: её чипы и «+ Тег». Чип — ссылка на список тега: все записи
 * каталога с ним, шаг каталога над окном. «+ Тег» открывает меню: все теги каталога чипами,
 * горят те, что стоят на записи, «+ Новый тег», который превращается в поле, и «Изменить…» —
 * лист тегов над окном. Само поле фокус не берёт: на телевизоре выехала бы клавиатура.
 * Меню — не шаг истории: Esc, щелчок и Tab в другом месте окна закрывают только его,
 * «Назад» уводит из окна вместе с меню.
 * На компьютере — под кнопкой, 380 px, на телефоне — панель у нижнего края экрана.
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
  const wasOpen = useRef(false);
  useEffect(() => {
    const active = document.activeElement;
    if (wasOpen.current && !open && (!active || active === document.body)) {
      plusRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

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
          className={cx(CHIP, 'bg-mauve-800 text-mauve-100 hover:bg-mauve-700')}
        >
          {tagLabel(tag)}
        </Link>
      ))}
      <button
        ref={plusRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={openMenu}
        className={cx(CHIP, 'bg-mauve-900 text-mauve-300')}
      >
        <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
        Тег
      </button>
      {open && (
        <div
          data-menu
          role="group"
          aria-label="Теги фильма"
          className="fixed inset-x-0 bottom-0 z-30 max-h-[70vh] overflow-y-auto rounded-t-xl border border-mauve-800 bg-mauve-950 p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-lg shadow-black/50 lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:left-0 lg:mt-1.5 lg:max-h-[360px] lg:w-[380px] lg:rounded-xl lg:pb-3"
        >
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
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
                      'border',
                      on
                        ? 'border-mauve-100 bg-mauve-100 text-mauve-950'
                        : 'border-mauve-800 text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100',
                    )}
                  >
                    {tagLabel(tag)}
                  </button>
                );
              })}
            </div>
          )}
          <div
            className={cx(
              'flex items-center justify-between gap-2',
              tags.length > 0 && 'mt-3 border-t border-mauve-800 pt-3',
            )}
          >
            {adding ? (
              <form
                className="flex flex-1 gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <input
                  autoFocus
                  aria-label="Название тега"
                  placeholder="Название тега"
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={30}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="h-8 min-w-0 flex-1 rounded-lg border border-mauve-700 bg-mauve-950 px-2.5 text-base text-mauve-100 placeholder:text-mauve-500 focus:border-mauve-300 focus:outline-none lg:text-sm"
                />
                <button
                  type="submit"
                  disabled={!name}
                  className="h-8 rounded-lg bg-accent px-3 text-sm font-semibold text-mauve-950 active:scale-[0.97] disabled:opacity-50 motion-safe:transition-transform"
                >
                  Добавить
                </button>
              </form>
            ) : (
              <>
                <button
                  ref={addRef}
                  type="button"
                  onClick={() => setAdding(true)}
                  className={cx(
                    CHIP,
                    'border border-dashed border-accent/50 text-accent hover:bg-mauve-900',
                  )}
                >
                  <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
                  Новый тег
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    openSheet({ to: '/tags' });
                  }}
                  className="inline-flex h-8 items-center rounded-lg px-2.5 text-sm font-semibold whitespace-nowrap text-accent hover:bg-mauve-900"
                >
                  Изменить…
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
