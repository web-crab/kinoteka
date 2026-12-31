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
import { tagLabel } from '../../shared/domain/filters';
import { ACTION, INK, TAP } from '../../shared/ui/buttonClass';
import { NewTag } from '../../shared/ui/NewTag';
import { Popup } from '../../shared/ui/Popup';
import { LISTS_WIDTH } from './StatusRow';

/** Чип тега: у записи под статусами и в меню, одного размера. */
const CHIP = cx(
  TAP,
  ACTION,
  'inline-flex h-9 items-center gap-1.5 rounded-full px-3 whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform tv:h-12 tv:px-4',
);

/**
 * Ряд чипов под открытым меню компьютера не рисуется: длинный торчал бы из-под панели справа,
 * а Tab и пульт заходили бы под неё. Высоту он держит ту, с какой его накрыли (`auto` в
 * {@link ROW}): тег, поставленный в меню, не переносит ряд, и меню не прыгает под курсором.
 */
const COVERED = 'lg:[content-visibility:hidden]';
/** Свою высоту браузер запоминает, пока ряд виден, поэтому `auto` здесь всегда. */
const ROW = 'flex flex-wrap gap-1.5 [contain-intrinsic-height:auto_36px]';

/**
 * Теги фильма: его чипы и «+ Тег». Чип — ссылка на список тега: все записи каталога с ним.
 * Фильма в каталоге нет — первый тег кладёт его туда без списка, последний снятый убирает.
 * «+ Тег» открывает меню: все теги каталога чипами, белые те, что стоят на записи, и «Новый
 * тег», тот же, что в колонке ({@link NewTag}).
 * Само поле при открытии меню фокус не берёт: на телевизоре выехала бы клавиатура.
 * Меню — не шаг истории: Esc и щелчок в другом месте закрывают только его, «Назад» уводит со
 * страницы вместе с меню. Tab ходит внутри него.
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
  // Чип тега из поля: он нарисуется, и фокус уйдёт на него.
  const [aim, setAim] = useState<{ tag: string } | null>(null);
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
    if (aim) chips.current.get(aim.tag)?.focus();
  }, [aim]);

  return (
    <div className="relative w-full">
      <div className={cx(ROW, open && COVERED)}>
        {mine.map((tag) => (
          <Link
            key={tag}
            to="/tag/$tag"
            params={{ tag }}
            className={cx(
              CHIP,
              'bg-mauve-800 text-mauve-200 hover:bg-mauve-700',
            )}
          >
            {tagLabel(tag)}
          </Link>
        ))}
        <button
          type="button"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => {
            justOpened.current = true;
            setOpen(true);
          }}
          className={cx(
            CHIP,
            'bg-mauve-900 text-mauve-200 hover:bg-mauve-800 hover:text-mauve-50',
          )}
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
          Тег
        </button>
      </div>
      {open && (
        <Popup
          data-menu
          aria-label="Теги фильма"
          onClose={close}
          // Сперва поле, потом меню.
          onEsc={(e) => {
            if (!adding) return;
            e.preventDefault();
            setAdding(false);
          }}
          // Панель открывается поверх «+ Тег»: второй щелчок двойного достался бы чипу под
          // курсором и поменял тег.
          onClickCapture={(e) => {
            if (justOpened.current && e.detail > 1) e.stopPropagation();
            else justOpened.current = false;
          }}
          className={cx(
            LISTS_WIDTH,
            'flex max-h-[70vh] flex-col gap-3 p-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:top-0 lg:left-0 lg:max-h-[390px] lg:origin-top-left lg:pb-3',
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
                        ? cx('bg-mauve-100', INK)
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
        </Popup>
      )}
    </div>
  );
}
