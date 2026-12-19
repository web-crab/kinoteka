import { Check, Plus, Search } from 'lucide-react';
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

// No size or colour here: a row adds its own (two text colours would fight in the CSS).
const ROW =
  'flex h-10 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left font-semibold whitespace-nowrap hover:bg-mauve-800';

/**
 * The tags of a saved title: its chips and «+ Тег». A chip or «+ Тег» opens a menu with a
 * field «Найти или создать» and every tag of the catalog, checked as on the title. The menu
 * is no step of history: Esc, a click or Tab elsewhere in the window close it alone; «Назад»
 * leaves the window, menu and all.
 * A computer: under the button, 250 px; a phone: a panel at the bottom of the screen.
 */
export function TagMenu(props: { item: Item }) {
  const { item } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const openSheet = useOpen();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const mine = item.tags ?? [];
  const tags = allTags(catalog);
  const typed = cleanTag(query);
  const found = tags.filter((t) =>
    t.toLowerCase().includes(typed.toLowerCase()),
  );
  const same = tags.find((t) => t.toLowerCase() === typed.toLowerCase());
  const exists = same !== undefined;

  const toggle = (tag: string) => {
    const on = !mine.includes(tag);
    services.catalog.change(
      toggleTag(item.id, tag, on),
      commitMessage.tag(on, tag, item.title),
    );
  };
  const create = (tag: string) => {
    services.catalog.change(
      addTag(item.id, tag),
      commitMessage.tag(true, tag, item.title),
    );
    setQuery('');
  };
  const close = () => {
    setOpen(false);
    setQuery('');
  };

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
    // Esc, wherever the focus is (it may fall to the page): the menu, not the window.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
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

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [
      ...(rootRef.current?.querySelectorAll<HTMLElement>(
        '[data-menu] input, [data-menu] button',
      ) ?? []),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = items[at + (e.key === 'ArrowDown' ? 1 : -1)];
    if (next) {
      e.preventDefault();
      next.focus();
    }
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

  // Each opening starts with an empty field, however the last one was closed.
  const openMenu = () => {
    if (open) return;
    setQuery('');
    setOpen(true);
  };

  return (
    <div
      ref={rootRef}
      className="relative flex flex-wrap gap-1.5"
      onKeyDown={onKeyDown}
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
          onClick={openMenu}
          className="inline-flex h-8 items-center rounded-full bg-mauve-800 px-3 text-sm font-semibold text-mauve-100 active:scale-[0.97] motion-safe:transition-transform"
        >
          {tag}
        </button>
      ))}
      <button
        ref={plusRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={openMenu}
        className="inline-flex h-8 items-center gap-1 rounded-full bg-mauve-900 px-3 text-sm font-semibold text-mauve-300 active:scale-[0.97] motion-safe:transition-transform"
      >
        <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
        Тег
      </button>
      {open && (
        <div
          data-menu
          role="group"
          aria-label="Теги фильма"
          className="fixed inset-x-0 bottom-0 z-30 max-h-[70vh] overflow-y-auto rounded-t-xl border border-mauve-800 bg-mauve-900 p-1.5 pb-[env(safe-area-inset-bottom)] shadow-lg shadow-black/40 lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:left-0 lg:mt-1.5 lg:max-h-[360px] lg:w-[250px] lg:rounded-xl lg:pb-1.5"
        >
          <label className="mb-1.5 flex h-10 items-center gap-2 rounded-[9px] border border-mauve-800 px-2.5 text-mauve-500 focus-within:border-mauve-400">
            <Search size={15} strokeWidth={2.2} aria-hidden="true" />
            <input
              autoFocus
              aria-label="Найти или создать"
              placeholder="Найти или создать"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={30}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (!typed) return;
                const hit = same ?? found[0];
                if (hit) {
                  toggle(hit);
                  setQuery('');
                } else create(typed);
              }}
              className="min-w-0 flex-1 bg-transparent text-base text-mauve-100 placeholder:text-mauve-400 focus:outline-none lg:text-sm"
            />
          </label>
          {found.map((tag) => {
            const on = mine.includes(tag);
            return (
              <label
                key={tag}
                className={`${ROW} cursor-pointer text-[15px] text-mauve-100 has-[:focus-visible]:bg-mauve-800`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggle(tag)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="grid size-[18px] flex-none place-items-center rounded border-[1.5px] border-mauve-400 text-mauve-950 peer-checked:border-mauve-100 peer-checked:bg-mauve-100"
                >
                  {on && <Check size={13} strokeWidth={3} />}
                </span>
                <span className="truncate">{tag}</span>
              </label>
            );
          })}
          {typed && !exists && (
            <button
              type="button"
              onClick={() => create(typed)}
              className={`${ROW} text-sm text-accent`}
            >
              Создать «{typed}»
            </button>
          )}
          <div aria-hidden="true" className="mt-1.5 mb-1.5 h-px bg-mauve-800" />
          <button
            type="button"
            onClick={() => {
              close();
              openSheet({ to: '/tags' });
            }}
            className={`${ROW} text-sm text-accent`}
          >
            Изменить теги…
          </button>
        </div>
      )}
    </div>
  );
}
