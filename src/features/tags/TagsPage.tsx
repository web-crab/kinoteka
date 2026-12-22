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
import { plural } from '../../shared/domain/titleMeta';
import type { Item } from '../../shared/domain/types';
import { Button } from '../../shared/ui/Button';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { NavRow } from '../../shared/ui/NavRow';

/** How many titles carry each tag. */
function countTags(items: readonly Item[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const i of items) {
    for (const t of i.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

function TagRow(props: {
  tag: string;
  tags: readonly string[];
  counts: Map<string, number>;
}) {
  const { tag } = props;
  const count = props.counts.get(tag) ?? 0;
  const services = useServices();
  const [draft, setDraft] = useState(tag);
  // The other tag this one would merge into, once «Сохранить» has asked about it.
  const [merge, setMerge] = useState<string | null>(null);
  return (
    <form
      aria-label={tag}
      className="mt-2.5 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const name = cleanTag(draft);
        if (!name || name === tag) return;
        // A name the catalog has, in any case, is that tag: the two would become one, which
        // cannot be undone. The first press asks, the second one merges.
        const same = props.tags.find(
          (t) => t !== tag && t.toLowerCase() === name.toLowerCase(),
        );
        if (same && merge !== same) {
          setMerge(same);
          return;
        }
        const to = same ?? name;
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
 * The dialog puts the focus on its first field as it opens, and a TV brings up its
 * keyboard for it: the heading takes the focus. The attribute, not React's autoFocus: that
 * one focuses on mount, before the dialog opens.
 */
const takeFocus = (el: HTMLElement | null) => el?.setAttribute('autofocus', '');

/** Rename (merging into an existing name, after a question) and delete tags. */
export default function TagsPage() {
  const { catalog } = useCatalog();
  const tags = allTags(catalog);
  const counts = countTags(catalog.items);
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
        tags.map((tag) => (
          <TagRow key={tag} tag={tag} tags={tags} counts={counts} />
        ))
      ) : (
        <p className="m-0 mt-4 text-[13px] text-mauve-400">Тегов пока нет.</p>
      )}
      <NavRow />
    </>
  );
}
