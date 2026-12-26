import { useRef } from 'react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import { commitMessage, createTag, findTag } from '../../shared/domain/catalog';
import { pickTag } from '../../shared/domain/place';
import { NewTag } from '../../shared/ui/NewTag';
import { useGoTo } from './useGoTo';

/**
 * «Новый тег» каталога ({@link NewTag}): на компьютере строка под последним тегом колонки,
 * слово под названиями тегов, плюс под их счётчиками. На телефоне — «+», закреплённый у
 * правого края ряда тегов, а поле встаёт на место всего ряда. Новый тег сразу открывается
 * своим списком, пустым; имя, которое уже есть, открывает тот тег.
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
  const buttonRef = useRef<HTMLButtonElement>(null);

  const submit = (name: string) => {
    const same = findTag(catalog, name);
    if (same === undefined) {
      services.catalog.change(createTag(name), commitMessage.createTag(name));
      // Всех типов и без фильтров: список нового тега не должен прятать то, что им отметят.
      const view = { ...here.view, kd: 'all' as const };
      goTo({ view, searching: false, q: '', tag: name });
    } else goTo(pickTag(here, same));
  };

  return (
    <div
      className={
        adding
          ? // На телефоне поле выше чипов ряда и встаёт на их середину: шапка той же высоты.
            'pb-[7px] max-lg:-mt-[3px] lg:mt-2 lg:pb-0'
          : 'absolute top-0 right-0 bg-linear-to-r from-transparent to-mauve-950 to-45% pl-7 lg:static lg:mt-2 lg:bg-none lg:pl-0'
      }
    >
      <NewTag
        adding={adding}
        onAdding={onAdding}
        onSubmit={submit}
        save="Создать"
        buttonRef={buttonRef}
        round
      />
    </div>
  );
}
