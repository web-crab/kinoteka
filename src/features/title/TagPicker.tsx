import { useState } from 'react';
import { useCatalog, useServices } from '../../app/context';
import { useSheetNav } from '../../app/nav';
import {
  addTag,
  allTags,
  cleanTag,
  commitMessage,
  toggleTag,
} from '../../shared/domain/catalog';
import type { Item } from '../../shared/domain/types';
import { Button } from '../../shared/ui/Button';
import { Chip } from '../../shared/ui/Chip';
import { Block } from '../../shared/ui/Block';

/** Tags of a saved title: toggles and a field for a new tag. */
export function TagPicker(props: { item: Item | undefined }) {
  const { item } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const nav = useSheetNav();
  const [draft, setDraft] = useState('');
  const tags = allTags(catalog);

  const manage = tags.length > 0 && (
    <button
      type="button"
      className="min-h-8 py-2 text-[13px] font-bold text-pink-400"
      onClick={() => nav.open('/tags')}
    >
      Изменить теги
    </button>
  );

  if (!item) {
    return (
      <Block title="Теги" action={manage}>
        <p className="m-0 mt-1 text-[13px] text-violet-300">
          Сначала выберите статус — потом можно ставить теги.
        </p>
      </Block>
    );
  }

  return (
    <Block title="Теги" action={manage}>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => {
            const on = item.tags?.includes(tag) ?? false;
            return (
              <Chip
                key={tag}
                pressed={on}
                onClick={() =>
                  services.catalog.change(
                    toggleTag(item.id, tag, !on),
                    commitMessage.tag(!on, tag, item.title),
                  )
                }
              >
                {tag}
              </Chip>
            );
          })}
        </div>
      )}
      <form
        className="mt-2.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const tag = cleanTag(draft);
          if (!tag) return;
          services.catalog.change(
            addTag(item.id, tag),
            commitMessage.tag(true, tag, item.title),
          );
          setDraft('');
        }}
      >
        <input
          aria-label="Новый тег"
          placeholder="Новый тег"
          maxLength={30}
          autoComplete="off"
          enterKeyHint="done"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="h-11 flex-1 rounded-xl border border-indigo-900 bg-gray-950 px-3 text-base"
        />
        <Button type="submit" variant="ghost">
          Добавить
        </Button>
      </form>
    </Block>
  );
}
