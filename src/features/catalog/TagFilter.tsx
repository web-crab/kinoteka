import { useEffect, useRef } from 'react';
import { useCatalog, useCatalogPlace } from '../../app/context';
import { tagLabel, tagLists } from '../../shared/domain/filters';
import { pickTag, tagOf } from '../../shared/domain/place';
import { FILTER_BUTTON, FilterLabel, GROUP_LABEL } from './KindTabs';
import { PlaceLink } from './PlaceLink';

const TAG_BUTTON = `${FILTER_BUTTON} rounded-full border border-mauve-800 current:border-mauve-100 current:bg-mauve-100 current:text-mauve-950 lg:border-0 lg:current:bg-mauve-800 lg:current:text-mauve-50`;

/**
 * Списки пользователя (в данных — теги): открыт один, в нём записи из всех статусов, у
 * каждого счётчик; пустые тоже на месте. На телефоне — ряд под поиском, на компьютере —
 * строки левой колонки. `alone`: в ряду телефона перед ними ничего нет.
 */
export function TagFilter(props: { alone?: boolean }) {
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const tags = tagLists(catalog);
  const current = tagOf(here);
  const ref = useRef<HTMLElement>(null);
  // Новый список встаёт в конец: ряд телефона и длинная колонка сами долистывают до него.
  const shown = useRef(current);
  useEffect(() => {
    if (current !== null && current !== shown.current) {
      ref.current
        ?.querySelector('[aria-current]')
        // В jsdom прокрутки нет.
        ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    shown.current = current;
  }, [current]);
  return (
    <nav
      ref={ref}
      aria-label="Списки"
      className="flex flex-none gap-1 lg:mt-5 lg:flex-col lg:gap-0.5"
    >
      {!props.alone && tags.length > 0 && (
        <span className="mt-1.5 mr-1 h-[22px] w-px flex-none bg-mauve-800 lg:hidden" />
      )}
      <p className={GROUP_LABEL}>Списки</p>
      {tags.map((f) => (
        <PlaceLink
          key={f.tag}
          to={pickTag(here, f.tag)}
          current={f.tag === current}
          className={TAG_BUTTON}
        >
          <FilterLabel name={tagLabel(f.tag)} count={f.count} />
        </PlaceLink>
      ))}
    </nav>
  );
}
