import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import {
  cleanTag,
  commitMessage,
  createTag,
  findTag,
} from '../../shared/domain/catalog';
import { pickTag } from '../../shared/domain/place';
import { TagNameField } from '../../shared/ui/TagNameField';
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
        // На телефоне поле выше чипов ряда и встаёт на их середину: шапка той же высоты.
        className="pb-[7px] max-lg:-mt-[3px] lg:mt-2 lg:pb-0"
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
        <TagNameField
          value={draft}
          onChange={setDraft}
          save="Создать"
          ready={Boolean(name)}
        />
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
