import { Plus } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { cleanTag } from '../domain/catalog';
import { cx } from '../lib/cx';
import { useFocusBack } from '../lib/useFocusBack';
import { TagNameField } from './TagNameField';

/** На телефоне — круглый «+» без слова, вровень с чипами ряда. */
const ROUND =
  'relative max-lg:before:absolute max-lg:before:top-0 max-lg:before:right-0 max-lg:before:size-11 max-lg:size-[34px] max-lg:justify-center max-lg:rounded-full max-lg:border-0 max-lg:bg-mauve-800 max-lg:px-0 max-lg:text-mauve-100';

/**
 * «Новый тег», один на левую колонку и меню тегов окна фильма: пунктирная строка — пустое
 * место под следующий тег. Нажатая, она уступает место полю той же высоты и ширины. Esc и
 * уход с пустого поля возвращают строку. Что делать с именем, решает тот, кто зовёт; он же
 * держит `adding`: вокруг поля от него зависит и остальное.
 */
export function NewTag(props: {
  adding: boolean;
  onAdding(on: boolean): void;
  /** Имя очищено и не пустое; поле после этого закрывается само. */
  onSubmit(name: string): void;
  /** Имя кнопки в поле: «Создать», «Добавить». */
  save: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  /** На телефоне — круглый «+», а не строка. */
  round?: boolean;
}) {
  const { adding, onAdding, buttonRef } = props;

  // Поле исчезло под фокусом — фокус возвращается кнопке: пульт не начинает с начала.
  useFocusBack(adding, buttonRef);

  if (adding) {
    return (
      <NewTagForm
        save={props.save}
        onSubmit={props.onSubmit}
        onClose={() => onAdding(false)}
      />
    );
  }
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => onAdding(true)}
      // Поле сбоку уже, чем у строк колонки, на толщину рамки: слово и плюс встают под
      // названия и счётчики тегов. Нажатие гасит, а не сжимает (решение пользователя
      // 26.12.2026): строка превращается в поле на том же месте, и слова не должны
      // сдвинуться. Поэтому кегль — как у поля (на телефоне 16 px: от меньшего iPhone
      // приближает страницу), и у обоих свой слой (`will-change`): меню стоит на дробном
      // пикселе, и без слоя кнопка и поле округляли строку по-разному.
      className={cx(
        'flex h-10 w-full flex-none items-center justify-between rounded-lg border-2 border-dashed border-mauve-800 px-2.5 text-base font-medium text-mauve-400 lg:text-[15px] wide:h-[46px] wide:text-lg hover:border-mauve-700 hover:text-mauve-100 will-change-transform active:opacity-70 motion-safe:transition-opacity',
        props.round && ROUND,
      )}
    >
      <span className={cx(props.round && 'max-lg:sr-only')}>Новый тег</span>
      <Plus
        size={18}
        strokeWidth={2.2}
        aria-hidden="true"
        className="flex-none wide:size-5"
      />
    </button>
  );
}

/** Живёт, пока поле открыто: каждый раз оно открывается пустым. */
function NewTagForm(props: {
  save: string;
  onSubmit(name: string): void;
  onClose(): void;
}) {
  const { onClose } = props;
  const [draft, setDraft] = useState('');
  const name = cleanTag(draft);
  return (
    <form
      aria-label="Новый тег"
      className="flex-none"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name) return;
        props.onSubmit(name);
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        onClose();
      }}
      onBlur={(e) => {
        if (!name && !e.currentTarget.contains(e.relatedTarget)) onClose();
      }}
    >
      <TagNameField
        // Той же высоты и кегля, что кнопка, на месте которой оно встало.
        className="wide:[&>input]:h-[46px] wide:[&>input]:text-lg wide:[&>button]:top-[7px]"
        value={draft}
        onChange={setDraft}
        save={props.save}
        placeholder="Новый тег"
        ready={Boolean(name)}
      />
    </form>
  );
}
