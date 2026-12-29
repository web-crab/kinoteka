import { deepEqual, Link } from '@tanstack/react-router';
import { createContext, use, useState, type ReactNode } from 'react';
import type { Item } from '../shared/domain/types';
import { ownClick } from '../shared/lib/ownClick';
import { titleTo } from './pages';

const ListContext = createContext<readonly string[] | undefined>(undefined);

/**
 * Записи списка, полными id по порядку, для ссылок внутри него: у страницы, открытой с его
 * карточки, есть стрелки к соседям.
 */
export function TitleList(props: {
  ids: readonly string[];
  children: ReactNode;
}) {
  // Тот же порядок — тот же массив: правка записи не рисует заново каждую ссылку списка.
  const [ids, setIds] = useState(props.ids);
  if (!deepEqual(ids, props.ids)) setIds(props.ids);
  return <ListContext value={ids}>{props.children}</ListContext>;
}

/**
 * Ссылка на страницу записи: она загружается заранее по наведению, касанию и фокусу (пульт
 * телевизора), а карточка передаёт ей свою запись — у страницы сразу есть название.
 */
export function TitleLink(props: {
  title: Pick<Item, 'media' | 'tmdb'>;
  item?: Item;
  className?: string;
  /** Запись открытой сейчас страницы: ни адреса, ни щелчка. */
  current?: boolean;
  /** Открывается вместо страницы на экране, на её шаге истории: «Назад» её минует. */
  replace?: boolean;
  /** Вторая ссылка туда же (весь баннер под кнопкой): пульт, Tab и чтение с экрана её обходят. */
  twin?: boolean;
  /** Зовётся, когда ссылка открывает страницу здесь, а не в новой вкладке. */
  onOpen?(): void;
  children: ReactNode;
}) {
  const { item, replace, className, children } = props;
  const list = use(ListContext);
  if (props.current) {
    return (
      <a aria-current="page" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link
      {...titleTo(props.title)}
      // У записи, открытой вместо другой (часть её коллекции), списка нет.
      state={{ item, list: replace ? undefined : list }}
      replace={replace}
      preload="intent"
      className={className}
      {...(props.twin && { tabIndex: -1, 'aria-hidden': true })}
      onClick={(e) => {
        if (ownClick(e)) props.onOpen?.();
      }}
    >
      {children}
    </Link>
  );
}
