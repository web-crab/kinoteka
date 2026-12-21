import { useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
import {
  allTags,
  cleanTag,
  commitMessage,
  deleteTag,
  renameTag,
} from '../../shared/domain/catalog';
import { renameInView } from '../../shared/domain/filters';
import { Button } from '../../shared/ui/Button';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { NavRow } from '../../shared/ui/NavRow';

function TagRow(props: { tag: string; count: number }) {
  const { tag, count } = props;
  const services = useServices();
  const [draft, setDraft] = useState(tag);
  return (
    <form
      aria-label={tag}
      className="mt-2.5 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const to = cleanTag(draft);
        if (!to || to === tag) return;
        // The last list first: the catalog change prunes names it does not know. An address
        // keeps the old name, and its choice loses the tag.
        services.view.set((v) => renameInView(v, tag, to));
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
        onChange={(e) => setDraft(e.target.value)}
        maxLength={30}
        autoComplete="off"
        className="h-11 flex-[1_1_160px] rounded-xl border border-mauve-800 bg-mauve-950 px-3 text-base"
      />
      <span className="min-w-[2ch] text-right text-[13px] text-mauve-400">
        {count}
      </span>
      <Button type="submit" variant="ghost">
        Сохранить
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
 * The dialog puts the focus on its first field as it opens, and a TV brings up its
 * keyboard for it: the heading takes the focus. The attribute, not React's autoFocus: that
 * one focuses on mount, before the dialog opens.
 */
const takeFocus = (el: HTMLElement | null) => el?.setAttribute('autofocus', '');

/** Rename (merging into an existing name) and delete tags. */
export default function TagsPage() {
  const { catalog } = useCatalog();
  const tags = allTags(catalog);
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
        Измените название и нажмите «Сохранить». Если такой тег уже есть, теги
        объединятся.
      </p>
      {tags.length ? (
        tags.map((tag) => (
          <TagRow
            key={tag}
            tag={tag}
            count={catalog.items.filter((i) => i.tags?.includes(tag)).length}
          />
        ))
      ) : (
        <p className="m-0 mt-4 text-[13px] text-mauve-400">Тегов пока нет.</p>
      )}
      <NavRow />
    </>
  );
}
