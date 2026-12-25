import { Check, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import {
  cleanTag,
  commitMessage,
  createTag,
  findTag,
} from '../../shared/domain/catalog';
import { pickTag } from '../../shared/domain/place';
import { useGoTo } from './useGoTo';

/**
 * «Новый тег»: на компьютере пунктирная строка под последним тегом колонки — пустое место
 * под следующий: слово стоит под названиями тегов, плюс — под их счётчиками. На телефоне —
 * «+», закреплённый у правого края ряда тегов. Нажатая, превращается в поле на своём месте
 * (на телефоне — на месте всего ряда). Новый тег сразу открывается своим списком, пустым;
 * имя, которое уже есть, открывает тот тег. Esc и уход с пустого поля возвращают кнопку.
 */
export function AddTag(props: {
  adding: boolean;
  onAdding(on: boolean): void;
}) {
  const { adding, onAdding } = props;
  const services = useServices();
  const { catalog } = useCatalog();
  const here = useCatalogPlace();
  const goTo = useGoTo();
  const [draft, setDraft] = useState('');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const name = cleanTag(draft);

  const close = () => {
    onAdding(false);
    setDraft('');
  };
  const submit = () => {
    if (!name) return;
    const same = findTag(catalog, name);
    if (same === undefined) {
      services.catalog.change(createTag(name), commitMessage.createTag(name));
      // Всех типов и без фильтров: список нового тега не должен прятать то, что им отметят.
      const view = { ...here.view, kd: 'all' as const };
      goTo({ view, searching: false, q: '', tag: name });
    } else goTo(pickTag(here, same));
    close();
  };

  // Поле исчезло под фокусом — фокус возвращается кнопке: пульт не начинает с начала.
  const was = useRef(adding);
  useEffect(() => {
    const active = document.activeElement;
    if (was.current && !adding && (!active || active === document.body)) {
      buttonRef.current?.focus();
    }
    was.current = adding;
  }, [adding]);

  if (adding) {
    return (
      <form
        aria-label="Новый тег"
        className="flex gap-1.5 pb-2.5 lg:mt-2 lg:pb-0"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          close();
        }}
        onBlur={(e) => {
          if (!name && !e.currentTarget.contains(e.relatedTarget)) close();
        }}
      >
        <input
          autoFocus
          aria-label="Название тега"
          placeholder="Название тега"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={30}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="h-[34px] min-w-0 flex-1 rounded-lg border border-mauve-700 bg-mauve-950 px-3 text-base placeholder:text-mauve-500 focus:border-mauve-300 focus:outline-none lg:h-10 lg:text-[15px]"
        />
        <button
          type="submit"
          aria-label="Создать"
          disabled={!name}
          className="grid h-[34px] w-10 flex-none place-items-center rounded-lg bg-accent text-mauve-950 active:scale-[0.97] disabled:opacity-50 motion-safe:transition-transform lg:h-10"
        >
          <Check size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </form>
    );
  }
  return (
    <div className="absolute top-0 right-0 bg-linear-to-r from-transparent to-mauve-950 to-45% pl-7 lg:static lg:mt-2 lg:bg-none lg:pl-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onAdding(true)}
        // Поле сбоку на пиксель уже, чем у строк колонки: с рамкой слово и плюс встают под
        // названия и счётчики тегов.
        className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-mauve-800 text-mauve-100 active:scale-[0.97] motion-safe:transition-transform lg:h-10 lg:w-full lg:justify-between lg:rounded-lg lg:border lg:border-dashed lg:border-mauve-700 lg:bg-transparent lg:px-[11px] lg:text-[15px] lg:font-medium lg:text-mauve-400 lg:hover:border-mauve-500 lg:hover:text-mauve-100"
      >
        <span className="max-lg:sr-only">Новый тег</span>
        <Plus
          size={18}
          strokeWidth={2.2}
          aria-hidden="true"
          className="flex-none"
        />
      </button>
    </div>
  );
}
