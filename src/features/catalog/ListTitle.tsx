import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import {
  cleanTag,
  commitMessage,
  deleteTag,
  findTag,
  renameTag,
} from '../../shared/domain/catalog';
import { tagLabel, tagLists } from '../../shared/domain/filters';
import { pickList, pickTag } from '../../shared/domain/place';
import { plural } from '../../shared/domain/titleMeta';
import { cx } from '../../shared/lib/cx';
import { buttonClass } from '../../shared/ui/buttonClass';
import { TagNameField } from '../../shared/ui/TagNameField';
import { Dropdown } from './Dropdown';
import { PlaceTitle } from './PlaceTitle';
import { useGoTo } from './useGoTo';

const records = (n: number) => plural(n, 'запись', 'записи', 'записей');

const MENU_ITEM =
  'flex h-10 flex-none items-center gap-3 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap hover:bg-mauve-800 active:scale-[0.98] motion-safe:transition-transform';

/**
 * Поле на месте названия, «Сохранить» — кнопка в нём, «Отмена» рядом. Имя другого тега
 * сперва спрашивает, объединить ли их: вопрос встаёт под полем со своими «Объединить» и
 * «Отмена», кнопки в поле на это время нет.
 */
function RenameForm(props: { tag: string; onDone(): void }) {
  const { tag, onDone } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const goTo = useGoTo();
  const [draft, setDraft] = useState(tagLabel(tag));
  // Тег, с которым этот объединится: о нём спросило первое «Сохранить».
  const [merge, setMerge] = useState<string | null>(null);
  // Поле открывается с выделенным именем: его чаще пишут заново, чем правят. Только при
  // открытии: щелчок в поле после вопроса ставит курсор, а не выделяет всё снова.
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), []);
  // Кнопка в поле уступает место вопросу. Нажали её саму — фокус пропал бы вместе с ней:
  // он переходит на «Объединить», и второе нажатие объединяет, как второй Enter в поле.
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const active = document.activeElement;
    if (merge !== null && (!active || active === document.body)) {
      yes.current?.focus();
    }
  }, [merge]);
  const submit = () => {
    const name = cleanTag(draft);
    if (!name) return;
    // На экране имя с заглавной буквы: нетронутое поле — не правка.
    if (name === tag || name === tagLabel(tag)) {
      onDone();
      return;
    }
    const same = findTag(catalog, name);
    const other = same === tag ? undefined : same;
    // Объединение не вернуть: первое нажатие спрашивает, второе объединяет.
    if (other !== undefined && merge !== other) {
      setMerge(other);
      return;
    }
    const to = other ?? name;
    services.catalog.change(
      renameTag(tag, to),
      commitMessage.renameTag(tag, to),
    );
    if (other !== undefined) {
      services.notify(
        `Тег «${tagLabel(tag)}» объединён с «${tagLabel(other)}»`,
      );
    }
    onDone();
    goTo(pickTag(here, to));
  };
  return (
    <form
      aria-label="Переименовать тег"
      // На компьютере поле выше названия и выступает из его строки, как «⋯»: страница
      // под ним не сдвигается.
      className="mb-5 flex flex-wrap items-center gap-2 lg:-mt-2 lg:mb-[13px]"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        onDone();
      }}
    >
      <TagNameField
        ref={input}
        // На телефоне поле делит строку с «Отмена», на компьютере оно своей ширины: 224 px.
        className="flex-1 sm:w-56 sm:flex-none"
        value={draft}
        onChange={(value) => {
          setDraft(value);
          setMerge(null);
        }}
        save={merge === null ? 'Сохранить' : null}
        ready={Boolean(cleanTag(draft))}
      />
      <p
        role="alert"
        className="m-0 w-full text-sm text-mauve-300 empty:hidden"
      >
        {merge !== null &&
          `Тег «${tagLabel(merge)}» уже есть, с ним ${records(
            tagLists(catalog).find((f) => f.tag === merge)?.count ?? 0,
          )}. Объединить их в один?`}
      </p>
      {merge !== null && (
        <button
          ref={yes}
          type="submit"
          className={buttonClass('primary', 'h-10!')}
        >
          Объединить
        </button>
      )}
      <button
        type="button"
        className={buttonClass('ghost', 'h-10!')}
        onClick={onDone}
      >
        Отмена
      </button>
    </form>
  );
}

/** Вопрос перед удалением: панель под названием, на телефоне — у нижнего края экрана. */
function DeletePanel(props: { tag: string; count: number; onDone(): void }) {
  const { tag, count, onDone } = props;
  const services = useServices();
  const here = useCatalogPlace();
  const goTo = useGoTo();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !ref.current?.contains(e.target)) {
        onDone();
      }
    };
    // Esc закрывает только вопрос, где бы ни был фокус.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onDone();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  });
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Удалить тег"
      className="fixed inset-x-0 bottom-0 z-30 rounded-t-[14px] bg-mauve-900 p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_16px_40px_rgb(0_0_0/0.6)] lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:right-0 lg:mt-2 lg:w-[340px] lg:rounded-[14px] lg:pb-4"
    >
      <p className="m-0 font-semibold break-words">
        Удалить тег «{tagLabel(tag)}»?
      </p>
      <p className="m-0 mt-1 text-sm text-mauve-400">
        {count
          ? `${records(count)} ${count % 10 === 1 && count % 100 !== 11 ? 'останется' : 'останутся'} в кинотеке.`
          : 'С ним нет записей.'}
      </p>
      <div className="mt-3.5 flex gap-2">
        <button
          type="button"
          className={buttonClass('primary', 'bg-red-400!')}
          onClick={() => {
            services.catalog.change(
              deleteTag(tag),
              commitMessage.deleteTag(tag),
            );
            services.notify(`Тег «${tagLabel(tag)}» удалён`);
            // Под удалённым тегом — последний статус; имени тега в адресе не остаётся.
            goTo(pickList(here, here.view.st));
          }}
        >
          Удалить
        </button>
        <button
          autoFocus
          type="button"
          className={buttonClass('ghost')}
          onClick={onDone}
        >
          Отмена
        </button>
      </div>
    </div>
  );
}

/**
 * Название списка со счётчиком; у списка тега справа «⋯»: переименовать и удалить.
 * Переименование идёт в поле на месте названия, удаление спрашивает; записи остаются в
 * кинотеке. Статус (`tag` — null) — просто название.
 */
export function ListTitle(props: {
  tag: string | null;
  /** Имя статуса, когда открыт он. */
  name: string;
  count: number;
  className?: string;
}) {
  const { tag } = props;
  // Начатое относится к своему тегу: открыли другой — его нет.
  const [doing, setDoing] = useState<{
    tag: string;
    what: 'rename' | 'delete';
  } | null>(null);
  const what = doing && doing.tag === tag ? doing.what : null;
  const ref = useRef<HTMLDivElement>(null);
  // Поле или вопрос закрылись под фокусом — он возвращается на «⋯». Сразу после
  // переименования кнопки ещё нет: адрес догоняет каталог, — тогда на следующем проходе.
  const refocus = useRef(false);
  const stop = () => {
    refocus.current = true;
    setDoing(null);
  };
  useEffect(() => {
    if (!refocus.current || what) return;
    const button = ref.current?.querySelector('button');
    if (!button) return;
    refocus.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) button.focus();
  });
  if (tag === null) {
    return (
      <PlaceTitle
        name={props.name}
        count={props.count}
        className={props.className}
      />
    );
  }
  if (what === 'rename') return <RenameForm tag={tag} onDone={stop} />;
  return (
    <div
      ref={ref}
      className="relative mb-5 flex items-start justify-between gap-3"
    >
      <PlaceTitle name={tagLabel(tag)} count={props.count} className="mb-0!" />
      <div className="-my-2 flex-none">
        <Dropdown
          name="Тег"
          label={
            <>
              <Ellipsis size={20} strokeWidth={2.2} aria-hidden="true" />
              <span className="sr-only">Изменить тег</span>
            </>
          }
          className={(open) =>
            cx(
              'grid size-10 place-items-center rounded-xl active:scale-[0.97] motion-safe:transition-transform',
              open
                ? 'bg-mauve-700 text-mauve-50'
                : 'bg-mauve-900 text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100',
            )
          }
        >
          <button
            type="button"
            className={cx(MENU_ITEM, 'text-mauve-200')}
            onClick={() => setDoing({ tag, what: 'rename' })}
          >
            <Pencil size={17} strokeWidth={2.2} aria-hidden="true" />
            Переименовать
          </button>
          <button
            type="button"
            className={cx(MENU_ITEM, 'text-red-400')}
            onClick={() => setDoing({ tag, what: 'delete' })}
          >
            <Trash2 size={17} strokeWidth={2.2} aria-hidden="true" />
            Удалить тег
          </button>
        </Dropdown>
      </div>
      {what === 'delete' && (
        <DeletePanel tag={tag} count={props.count} onDone={stop} />
      )}
    </div>
  );
}
