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
  hasTag,
  renameTag,
} from '../../shared/domain/catalog';
import { tagLabel, tagLists } from '../../shared/domain/filters';
import { undo } from '../../shared/domain/replay';
import type { Catalog, Recipe } from '../../shared/domain/types';
import { plural } from '../../shared/domain/titleMeta';
import { focusLost } from '../../shared/lib/useFocusBack';
import { useDismiss } from '../../shared/lib/useDismiss';
import { cx } from '../../shared/lib/cx';
import { stops, walk } from '../../shared/lib/walk';
import { buttonClass } from '../../shared/ui/buttonClass';
import { TagNameField } from '../../shared/ui/TagNameField';
import { Dropdown, MENU_ITEM } from './Dropdown';
import { PlaceTitle } from './PlaceTitle';

const records = (n: number) => plural(n, 'запись', 'записи', 'записей');

/** Что будет с записями удалённого тега: лежащие без списка держал только он. */
function fate(c: Catalog, tag: string, count: number): string {
  const gone = c.items.filter(
    (i) => !i.status && i.tags?.length === 1 && i.tags[0] === tag,
  ).length;
  const stay = count - gone;
  const parts = [
    stay &&
      `${plural(stay, 'запись останется', 'записи останутся', 'записей останутся')} в кинотеке`,
    gone &&
      `${plural(gone, 'запись без списка уйдёт', 'записи без списка уйдут', 'записей без списка уйдут')} вместе с ним`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(', ')}.` : 'С ним нет записей.';
}

/** Правка, после которой тега `tag` нет, и сообщение о ней с «Отменить». */
function changeWithUndo(
  { catalog, notify }: Services,
  recipe: Recipe,
  message: string,
  tag: string,
  text: string,
) {
  const before = catalog.get().catalog;
  catalog.change(recipe, message);
  const after = catalog.get().catalog;
  notify(text, () => {
    catalog.change(
      undo(before, after, new Date().toISOString()),
      commitMessage.undo(message),
    );
    notify(`Тег «${tagLabel(tag)}» вернулся`);
  });
}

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
    // Одним нажатием тег не исчезает: первое нажатие спрашивает, второе объединяет.
    if (other !== undefined && merge !== other) {
      setMerge(other);
      return;
    }
    const to = other ?? name;
    // Имя меняется вместе со страницей, в одной отрисовке: раньше или позже на экране на миг
    // был бы адрес без тега.
    const stop = router.subscribe('onBeforeRouteMount', () => {
      stop();
      const message = commitMessage.renameTag(tag, to);
      if (other === undefined) {
        services.catalog.change(renameTag(tag, to), message);
      } else {
        changeWithUndo(
          services,
          renameTag(tag, to),
          message,
          tag,
          `Тег «${tagLabel(tag)}» объединён с «${tagLabel(other)}»`,
        );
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
      className="mb-5 flex flex-wrap items-start gap-2 lg:-mt-2 lg:mb-[13px]"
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
      <p role="alert" className="w-full text-sm text-mauve-300 empty:hidden">
        {merge !== null &&
          `Тег «${tagLabel(merge)}» уже есть, с ним ${records(
            tagLists(catalog).find((f) => f.tag === merge)?.count ?? 0,
          )}. Всё из «${tagLabel(tag)}» перейдёт в него, а тега «${tagLabel(tag)}» не станет.`}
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
  const { catalog } = useCatalog();
  const router = useRouter();
  const back = useBack();
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onDone);
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Удалить тег"
      // Стрелки пульта ходят между кнопками и наружу не ведут: панель лежит поверх порядка и
      // карточек, и фокус ушёл бы под неё, а вопрос остался бы открытым.
      onKeyDown={(e) => {
        walk(e, [stops(ref.current, 'button')]);
        if (e.key.startsWith('Arrow')) e.preventDefault();
      }}
      className="fixed inset-x-0 bottom-0 z-30 rounded-t-[14px] bg-mauve-900 p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_16px_40px_rgb(0_0_0/0.6)] lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:right-0 lg:mt-2 lg:w-[340px] lg:rounded-[14px] lg:pb-4"
    >
      <p className="font-semibold break-words">
        Удалить тег «{tagLabel(tag)}»?
      </p>
      <p className="mt-1 text-sm text-mauve-400">{fate(catalog, tag, count)}</p>
      <div className="mt-3.5 flex gap-2">
        <button
          type="button"
          className={buttonClass('danger')}
          onClick={() => {
            // Вопрос закрыт сразу: второе нажатие увело бы ещё на шаг, а на «Вперёд» он стоял
            // бы снова.
            onDone();
            // Сперва уходим, потом удаляем: на миг на экране был бы список без тега.
            const stop = router.subscribe('onResolved', () => {
              stop();
              changeWithUndo(
                services,
                deleteTag(tag),
                commitMessage.deleteTag(tag),
                tag,
                `Тег «${tagLabel(tag)}» удалён`,
              );
            });
            back();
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
 * кинотеке, кроме тех, что лежат без списка с одним этим тегом. Статус (`tag` — null) — просто название.
 */
export function ListTitle(props: {
  tag: string | null;
  /** Имя статуса, когда открыт он. */
  name: string;
  count: number;
  className?: string;
}) {
  const { tag } = props;
  const { catalog } = useCatalog();
  // Начатое относится к своему тегу: открыли другой — его нет.
  const [doing, setDoing] = useState<{
    tag: string;
    what: 'rename' | 'delete';
  } | null>(null);
  const what = doing && doing.tag === tag ? doing.what : null;
  const ref = useRef<HTMLDivElement>(null);
  // Поле или вопрос закрылись под фокусом — он возвращается на «⋯».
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
    if (focusLost()) button.focus();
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
  // Тега в каталоге нет (старая ссылка): ни считать, ни менять нечего.
  const known = hasTag(catalog, tag);
  if (what === 'rename') return <RenameForm tag={tag} onDone={stop} />;
  return (
    <div
      ref={ref}
      className="relative mb-5 flex items-start justify-between gap-3"
    >
      <PlaceTitle
        name={tagLabel(tag)}
        count={known ? props.count : undefined}
        className="mb-0!"
      />
      {known && (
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
      )}
      {what === 'delete' && (
        <DeletePanel tag={tag} count={props.count} onDone={stop} />
      )}
    </div>
  );
}
