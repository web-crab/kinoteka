import { useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
import {
  allTags,
  cleanTag,
  commitMessage,
  deleteTag,
  findTag,
  renameTag,
} from '../../shared/domain/catalog';
import { tagCounts } from '../../shared/domain/filters';
import { plural } from '../../shared/domain/titleMeta';
import { Button } from '../../shared/ui/Button';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { NavRow } from '../../shared/ui/NavRow';

function TagRow(props: { tag: string; counts: Map<string, number> }) {
  const { tag } = props;
  const count = props.counts.get(tag) ?? 0;
  const services = useServices();
  const { catalog } = useCatalog();
  const [draft, setDraft] = useState(tag);
  // Тег, с которым этот объединится: о нём спросило первое «Сохранить».
  const [merge, setMerge] = useState<string | null>(null);
  return (
    <form
      aria-label={tag}
      className="mt-2.5 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const name = cleanTag(draft);
        if (!name || name === tag) return;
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
      <input
        aria-label="Название тега"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setMerge(null);
        }}
        maxLength={30}
        autoComplete="off"
        className="h-11 flex-[1_1_160px] rounded-xl border border-mauve-800 bg-mauve-950 px-3 text-base"
      />
      <span className="min-w-[2ch] text-right text-[13px] text-mauve-400">
        {count}
      </span>
      <Button type="submit" variant="ghost">
        {merge === null
          ? 'Сохранить'
          : `Объединить с «${merge}», ${plural(props.counts.get(merge) ?? 0, 'запись', 'записи', 'записей')}?`}
      </Button>
      <ConfirmButton
        label="Удалить"
        confirmLabel={count ? `Снять с ${count} и удалить?` : 'Точно удалить?'}
        onConfirm={() => {
          services.catalog.change(deleteTag(tag), commitMessage.deleteTag(tag));
          services.notify(`Тег «${tag}» удалён`);
        }}
      />
    </form>
  );
}

/**
 * Диалог, открываясь, ставит фокус на первое поле, и телевизор выдвигает клавиатуру: фокус
 * берёт заголовок. Атрибутом, а не autoFocus React: тот фокусирует при монтировании, до
 * открытия диалога.
 */
const takeFocus = (el: HTMLElement | null) => el?.setAttribute('autofocus', '');

/** Лист тегов: переименовать (имя другого тега объединяет их, после вопроса) и удалить. */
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
      <p className="m-0 mt-1 text-[13px] text-mauve-400">
        Измените название и нажмите «Сохранить». Если такой тег уже есть, кнопка
        спросит, объединить ли их.
      </p>
      {tags.length ? (
        tags.map((tag) => <TagRow key={tag} tag={tag} counts={counts} />)
      ) : (
        <p className="m-0 mt-4 text-[13px] text-mauve-400">Тегов пока нет.</p>
      )}
      <NavRow />
    </>
  );
}
