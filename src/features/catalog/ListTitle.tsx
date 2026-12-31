import { useRouter } from '@tanstack/react-router';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
import type { Services } from '../../app/services';
import { useBack } from '../../app/pages';
import {
  cleanTag,
  commitMessage,
  deleteTag,
  findTag,
  renameTag,
  returnTag,
} from '../../shared/domain/catalog';
import { tagLabel } from '../../shared/domain/filters';
import type { Catalog } from '../../shared/domain/types';
import { focusLost, useFocusBack } from '../../shared/lib/useFocusBack';
import { cx } from '../../shared/lib/cx';
import {
  buttonClass,
  LOW,
  MENU_ITEM,
  TAP_40,
} from '../../shared/ui/buttonClass';
import { TagNameField } from '../../shared/ui/TagNameField';
import { Dropdown, MenuHead } from './Dropdown';
import { PlaceTitle } from './PlaceTitle';

/** Что будет с записями удалённого тега: лежащие без списка держал только он. */
function fate(c: Catalog, tag: string, count: number): string {
  const gone = c.items.filter(
    (i) => !i.status && i.tags?.length === 1 && i.tags[0] === tag,
  ).length;
  if (!count) return 'В нём ничего нет.';
  if (!gone) return 'Из кинотеки ничего не пропадёт.';
  const lost = `Всё, что без списка (${gone}), уйдёт вместе с ним.`;
  return gone < count ? `${lost} Остальное останется.` : lost;
}

/** «Отменить» в тосте: тег `tag` из каталога `was`; с `into` его объединили. */
const undo =
  (services: Services, was: Catalog, tag: string, into?: string) => () => {
    services.catalog.change(
      returnTag(was, tag, into),
      commitMessage.returnTag(tag),
    );
    services.notify(`«${tagLabel(tag)}» — снова на месте`);
  };

/**
 * Поле на месте названия, «Сохранить» — кнопка в нём, «Отмена» рядом. Имя другого тега
 * сперва спрашивает, объединить ли их: вопрос встаёт под полем со своими «Объединить» и
 * «Отмена», кнопки в поле на это время нет.
 */
function RenameForm(props: { tag: string; onDone(): void }) {
  const { tag, onDone } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const router = useRouter();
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
    if (merge !== null && focusLost()) {
      yes.current?.focus();
    }
  }, [merge]);
  const submit = () => {
    const name = cleanTag(draft);
    if (!name) return;
    // На экране имя с заглавной буквы: нетронутое поле — не правка, даже если в старом имени
    // есть знаки, которых теперь не пишут.
    if (name === tag || draft === tagLabel(tag) || name === tagLabel(tag)) {
      onDone();
      return;
    }
    const same = findTag(catalog, name);
    const other = same === tag ? undefined : same;
    // Первое нажатие спрашивает, второе объединяет.
    if (other !== undefined && merge !== other) {
      setMerge(other);
      return;
    }
    const to = other ?? name;
    // Имя меняется вместе со страницей, в одной отрисовке: раньше или позже на экране на миг
    // был бы адрес без тега.
    const stop = router.subscribe('onBeforeRouteMount', () => {
      stop();
      const was = services.catalog.get().catalog;
      services.catalog.change(
        renameTag(tag, to),
        commitMessage.renameTag(tag, to),
      );
      if (other !== undefined) {
        services.notify(`«${tagLabel(tag)}» — теперь «${tagLabel(other)}»`, {
          undo: undo(services, was, tag, other),
        });
      }
    });
    onDone();
    void router.navigate({
      to: '/tag/$tag',
      params: { tag: to },
      search: true,
      replace: true,
    });
  };
  return (
    <form
      aria-label="Переименовать тег"
      // На компьютере поле выше названия и выступает из его строки, как «⋯»: страница
      // под ним не сдвигается.
      className="mb-5 flex flex-wrap items-start gap-2 lg:-mt-2 lg:mb-[13px] tv:mb-[9px]"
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
        className="w-full text-sm break-words text-mauve-200 tv:text-lg empty:hidden"
      >
        {merge !== null &&
          `Тег «${tagLabel(merge)}» уже есть. Объединить? Имя «${tagLabel(tag)}» исчезнет.`}
      </p>
      {merge !== null && (
        <button ref={yes} type="submit" className={buttonClass('primary', LOW)}>
          Объединить
        </button>
      )}
      <button
        type="button"
        className={buttonClass('ghost', LOW)}
        onClick={onDone}
      >
        Отмена
      </button>
    </form>
  );
}

/**
 * Вопрос перед удалением: стоит в меню «⋯» на месте пунктов. Закрывает его само меню, как после
 * любой своей кнопки.
 */
function DeleteQuestion(props: { tag: string; count: number }) {
  const { tag, count } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const router = useRouter();
  const back = useBack();
  return (
    <div
      role="group"
      aria-label="Удалить тег"
      className="p-3 lg:w-[332px] tv:w-[392px] tv:text-xl"
    >
      <p className="font-semibold break-words text-mauve-50">
        Удалить тег «{tagLabel(tag)}»?
      </p>
      <p className="mt-1 text-sm text-mauve-400 tv:text-lg">
        {fate(catalog, tag, count)}
      </p>
      <div className="mt-3.5 flex gap-2">
        <button
          type="button"
          className={buttonClass('remove')}
          onClick={() => {
            // Сперва уходим, потом удаляем: на миг на экране был бы список без тега.
            const stop = router.subscribe('onResolved', () => {
              stop();
              const was = services.catalog.get().catalog;
              services.catalog.change(
                deleteTag(tag),
                commitMessage.deleteTag(tag),
              );
              services.notify(`«${tagLabel(tag)}» — в прошлом`, {
                undo: undo(services, was, tag),
              });
            });
            back();
          }}
        >
          Удалить
        </button>
        {/* Фокус здесь: лишнее нажатие ничего не удалит. */}
        <button autoFocus type="button" className={buttonClass('ghost')}>
          Отмена
        </button>
      </div>
    </div>
  );
}

/** Что в меню «⋯»: пункты или вопрос. Закрытое меню содержимого не держит, и вопрос забыт. */
function TagActions(props: { tag: string; count: number; onRename(): void }) {
  const [asking, setAsking] = useState(false);
  if (asking) return <DeleteQuestion tag={props.tag} count={props.count} />;
  return (
    <>
      {/* Длинное имя на телефоне видно целиком только здесь. */}
      <MenuHead>Тег «{tagLabel(props.tag)}»</MenuHead>
      <button
        type="button"
        className={cx(MENU_ITEM, 'text-mauve-200')}
        onClick={props.onRename}
      >
        <Pencil size={18} strokeWidth={2.2} aria-hidden="true" />
        Переименовать
      </button>
      <button
        type="button"
        className={cx(MENU_ITEM, 'text-red-400')}
        onClick={(e) => {
          // До меню нажатие не доходит: оно закрылось бы.
          e.stopPropagation();
          setAsking(true);
        }}
      >
        <Trash2 size={18} strokeWidth={2.2} aria-hidden="true" />
        Удалить тег
      </button>
    </>
  );
}

/**
 * Название списка со счётчиком; у списка тега справа «⋯»: переименовать и удалить.
 * Переименование идёт в поле на месте названия, удаление спрашивает; записи остаются в
 * кинотеке, кроме тех, что лежат без списка с одним этим тегом. Статус (`tag` — null) — просто название.
 */
export function ListTitle(props: {
  tag: string | null;
  /** Имя статуса, когда открыт он. */
  name: string;
  count: number;
}) {
  const { tag } = props;
  // На телефоне список уже назван нижней полосой, а тег — рядом тегов: название видно только
  // при нуле, пустая страница объясняет себя сама. Программа чтения с экрана слышит его всегда.
  // «⋯» тега стоит тогда в ряду типов, справа от порядка (`menu` у `ListHead`).
  const named = props.count > 0;
  const [renaming, setRenaming] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useFocusBack(renaming, button);
  if (tag === null) {
    return (
      <PlaceTitle
        name={props.name}
        count={props.count}
        className={cx(named && 'max-lg:sr-only')}
      />
    );
  }
  if (renaming)
    return <RenameForm tag={tag} onDone={() => setRenaming(false)} />;
  return (
    <div
      className={cx(
        'relative mb-5 flex items-start justify-between gap-3',
        named && 'max-lg:mb-0',
      )}
    >
      <PlaceTitle
        name={tagLabel(tag)}
        count={props.count}
        className={cx('mb-0!', named && 'max-lg:sr-only')}
      />
      <Dropdown
        ref={button}
        name="Тег"
        outer={cx(
          '-my-2 tv:-my-3',
          // Вровень с порядком: ряд типов начинается на 8 px выше, а кнопка в нём 40 из 44.
          named && 'max-lg:absolute max-lg:-top-1.5 max-lg:right-0 max-lg:my-0',
        )}
        label={
          <>
            <Ellipsis size={20} strokeWidth={2.2} aria-hidden="true" />
            <span className="sr-only">Изменить тег</span>
          </>
        }
        className={(open) =>
          cx(
            TAP_40,
            'relative grid size-10 place-items-center rounded-xl active:scale-[0.94] motion-safe:transition-transform tv:size-12',
            open
              ? 'bg-mauve-800 text-mauve-50'
              : 'bg-mauve-900 text-mauve-200 hover:bg-mauve-800 hover:text-mauve-50',
          )
        }
      >
        <TagActions
          tag={tag}
          count={props.count}
          onRename={() => setRenaming(true)}
        />
      </Dropdown>
    </div>
  );
}
