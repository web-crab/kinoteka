import { useEffect, useRef, useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
import {
  allTags,
  cleanTag,
  commitMessage,
  deleteTag,
  findTag,
  renameTag,
} from '../../shared/domain/catalog';
import { tagCounts, tagLabel } from '../../shared/domain/filters';
import { plural } from '../../shared/domain/titleMeta';
import { buttonClass } from '../../shared/ui/buttonClass';
import { NavRow } from '../../shared/ui/NavRow';
import { TagNameField } from '../../shared/ui/TagNameField';
import { TrashButton } from '../../shared/ui/TrashButton';

function TagRow(props: { tag: string; counts: Map<string, number> }) {
  const { tag } = props;
  const count = props.counts.get(tag) ?? 0;
  const services = useServices();
  const { catalog } = useCatalog();
  const [draft, setDraft] = useState(tagLabel(tag));
  // Тег, с которым этот объединится: о нём спросило первое «Сохранить».
  const [merge, setMerge] = useState<string | null>(null);
  const name = cleanTag(draft);
  // На экране имя с заглавной буквы: нетронутое поле — не правка.
  const changed = Boolean(name) && name !== tag && name !== tagLabel(tag);
  // Кнопка в поле уступает место вопросу. Нажали её саму — фокус пропал бы вместе с ней:
  // он переходит на «Объединить».
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const active = document.activeElement;
    if (merge !== null && (!active || active === document.body)) {
      yes.current?.focus();
    }
  }, [merge]);
  return (
    <form
      aria-label={tag}
      className="mt-2 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!changed) return;
        // Имя, которое в каталоге есть в любом регистре, — тот тег: два стали бы одним, и
        // этого не вернуть. Первое нажатие спрашивает, второе объединяет.
        const found = findTag(catalog, name);
        const same = found === tag ? undefined : found;
        if (same !== undefined && merge !== same) {
          setMerge(same);
          return;
        }
        const to = same ?? name;
        services.catalog.change(
          renameTag(tag, to),
          commitMessage.renameTag(tag, to),
        );
        services.notify(`«${tag}» → «${to}»`);
      }}
    >
      <TagNameField
        standing
        panel
        className="min-w-40 flex-1"
        value={draft}
        onChange={(value) => {
          setDraft(value);
          setMerge(null);
        }}
        save={merge === null ? 'Сохранить' : null}
        ready={changed}
      />
      <span className="min-w-[2ch] text-right text-sm text-mauve-400 tabular-nums">
        {count}
      </span>
      <TrashButton
        label="Удалить"
        question={count ? `Снять с ${count} и удалить?` : 'Точно удалить?'}
        onConfirm={() => {
          services.catalog.change(deleteTag(tag), commitMessage.deleteTag(tag));
          services.notify(`Тег «${tag}» удалён`);
        }}
      />
      {merge !== null && (
        <button
          ref={yes}
          type="submit"
          className={buttonClass('primary', 'h-10! w-full text-sm')}
        >
          {`Объединить с «${tagLabel(merge)}», ${plural(props.counts.get(merge) ?? 0, 'запись', 'записи', 'записей')}?`}
        </button>
      )}
    </form>
  );
}

/**
 * Диалог, открываясь, ставит фокус на первое поле, и телевизор выдвигает клавиатуру: фокус
 * берёт заголовок. Атрибутом, а не autoFocus React: тот фокусирует при монтировании, до
 * открытия диалога.
 */
const takeFocus = (el: HTMLElement | null) => el?.setAttribute('autofocus', '');

/**
 * Лист тегов: переименовать (имя другого тега объединяет их, после вопроса) и удалить. Поле
 * то же, что везде у тегов: галочка в нём горит, когда имя изменили.
 */
export default function TagsPage() {
  const { catalog } = useCatalog();
  const tags = allTags(catalog);
  const counts = tagCounts(catalog.items);
  return (
    <>
      <h2
        ref={takeFocus}
        id="sheet-title"
        tabIndex={-1}
        className="m-0 font-display text-xl leading-[1.15] font-bold outline-none"
      >
        Теги
      </h2>
      {tags.length ? (
        <div className="mt-4">
          {tags.map((tag) => (
            <TagRow key={tag} tag={tag} counts={counts} />
          ))}
        </div>
      ) : (
        <p className="m-0 mt-4 text-sm text-mauve-400">Тегов пока нет.</p>
      )}
      <NavRow />
    </>
  );
}
