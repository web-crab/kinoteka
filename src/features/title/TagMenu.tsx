import { Plus } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useCatalog, useServices } from '../../app/context';
import { useOpen } from '../../app/overlay';
import {
  addTag,
  allTags,
  cleanTag,
  commitMessage,
  toggleTag,
} from '../../shared/domain/catalog';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { nearest, type Direction } from '../../shared/lib/nearest';

/** A tag's chip: the title's under the lists and the menu's, one size. */
const CHIP =
  'inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform';

const ARROWS: Partial<Record<string, Direction>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

/**
 * The tags of a saved title: its chips and «+ Тег». A chip or «+ Тег» opens a menu with
 * every tag of the catalog as a chip, lit when on the title, and «+ Новый тег», which
 * turns into a field. No field takes the focus by itself: on a TV it brings up the
 * keyboard. The menu is no step of history: Esc, a click or Tab elsewhere in the window
 * close it alone; «Назад» leaves the window, menu and all.
 * A computer: under the button, 380 px; a phone: a panel at the bottom of the screen.
 */
export function TagMenu(props: { item: Item }) {
  const { item } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const openSheet = useOpen();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  // Where the focus goes once the menu is drawn: a tag's chip, or «Новый тег» (null).
  const [aim, setAim] = useState<{ tag: string | null } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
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
  // A name the catalog has, in any case, puts that tag on; a new one is made first.
  const submit = () => {
    if (!name) return;
    const same = tags.find((t) => t.toLowerCase() === name.toLowerCase());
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

  // A click or Tab elsewhere in the window closes the menu. Not the left column: its click
  // closes the window, menu included, by itself.
  useEffect(() => {
    if (!open) return;
    const outside = (target: EventTarget | null) =>
      target instanceof Node &&
      !rootRef.current?.contains(target) &&
      Boolean((target as Element).parentElement?.closest('[data-window]'));
    const onDown = (e: PointerEvent) => {
      if (outside(e.target)) close();
    };
    // Esc, wherever the focus is (it may fall to the page): the field first, then the
    // menu, never the window.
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

  // Arrows go to the nearest chip or button that way, as a remote does; with none that
  // way the browser has the key. In the field, left and right move the caret.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = ARROWS[e.key];
    const from = document.activeElement;
    if (!dir || !(from instanceof HTMLElement) || !menuRef.current) return;
    if (from instanceof HTMLInputElement && (dir === 'left' || dir === 'right'))
      return;
    const items = [
      ...menuRef.current.querySelectorAll<HTMLElement>('button:enabled, input'),
    ].filter((el) => el !== from);
    // -1, none that way: no element.
    const to =
      items[
        nearest(
          from.getBoundingClientRect(),
          items.map((el) => el.getBoundingClientRect()),
          dir,
        )
      ];
    if (!to) return;
    e.preventDefault();
    to.focus();
  };

  // A menu closed with the focus lost (it was in the menu, or on the page): back to «+ Тег».
  const wasOpen = useRef(false);
  useEffect(() => {
    const active = document.activeElement;
    if (wasOpen.current && !open && (!active || active === document.body)) {
      plusRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  // Each opening starts on the chip it came from (the first for «+ Тег»), with no field.
  const openMenu = (tag?: string) => {
    if (open) return;
    setAdding(false);
    setDraft('');
    setOpen(true);
    setAim({ tag: tag ?? tags[0] ?? null });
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
        <button
          key={tag}
          type="button"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => openMenu(tag)}
          className={cx(CHIP, 'bg-mauve-800 text-mauve-100')}
        >
          {tag}
        </button>
      ))}
      <button
        ref={plusRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => openMenu()}
        className={cx(CHIP, 'bg-mauve-900 text-mauve-300')}
      >
        <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
        Тег
      </button>
      {open && (
        <div
          ref={menuRef}
          data-menu
          role="group"
          aria-label="Теги фильма"
          onKeyDown={onKeyDown}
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
                    {tag}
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
                  className="h-8 rounded-lg bg-accent px-3 text-sm font-bold text-mauve-950 active:scale-[0.97] disabled:opacity-50 motion-safe:transition-transform"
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
                  className="inline-flex h-8 items-center rounded-lg px-2.5 text-sm font-bold whitespace-nowrap text-accent hover:bg-mauve-900"
                >
                  Изменить теги…
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
