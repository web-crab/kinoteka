import { useState } from 'react';
import { useServices } from '../../app/context';
import type { Card } from '../../shared/domain/card';
import {
  commitMessage,
  itemOf,
  leaveList,
  returnToList,
  setStatus,
} from '../../shared/domain/catalog';
import { statusInfo } from '../../shared/domain/labels';
import type { Item, Recipe } from '../../shared/domain/types';
import { useSavedKind } from '../../shared/title';

const LATER = statusInfo('later');

/**
 * Кнопка «Напотом» карточки: кладёт запись в список, нажатая — убирает из него. Теги остаются,
 * и с ними запись стоит в каталоге без списка (`leaveList`). Убрали и нажали снова — запись
 * возвращается как была (`returnToList`), как и на её странице. `quiet` — без тоста: у кнопки
 * меняются и слова.
 *
 * Запись ложится сразу, с типом карточки, а тип TMDB, если он другой, — следом: сайт, закрытый
 * раньше ответа, терял бы её.
 */
export function useLater(card: Card, quiet = false) {
  const services = useServices();
  const kindToSave = useSavedKind();
  // Запись, которую этой кнопкой убрали из списка.
  const [gone, setGone] = useState<Item>();
  const { item, status } = card;
  const message = commitMessage.status(LATER.name, item.title);
  const put = (recipe: Recipe) => {
    services.catalog.change(recipe, message);
    if (!quiet) {
      services.notify(`«${item.title}» — напотом`, { mark: 'later' });
    }
  };
  const toggle = async () => {
    if (status === 'later') {
      const was = itemOf(services.catalog.get().catalog, item.id);
      services.catalog.change(
        leaveList(item.id, LATER.key),
        commitMessage.leave(LATER.name, item.title),
      );
      setGone(was);
      if (quiet) return;
      // Промах возвращает второе нажатие. Где показывают только своё, кнопка ушла вместе с
      // карточкой: там вернуть можно из тоста.
      const undo = was && card.own ? () => put(returnToList(was)) : undefined;
      services.notify(`«${item.title}» — уже не напотом`, {
        undo,
        mark: 'left',
      });
      return;
    }
    if (gone && !status) {
      put(returnToList(gone));
      return;
    }
    const own = () => itemOf(services.catalog.get().catalog, item.id);
    const kind = own()?.kind ?? item.kind;
    // Спрашивают до правки: у записи каталога тип уже свой.
    const asked = kindToSave(card);
    put(setStatus(item, LATER.key, kind, new Date().toISOString()));
    const real = await asked;
    if (real === kind) return;
    // Пока ждали, запись могли убрать: вернётся она уже с верным типом.
    setGone((was) => was && { ...was, kind: real });
    if (!own()) return;
    services.catalog.change((c) => {
      const saved = c.items.find((i) => i.id === item.id);
      if (saved) saved.kind = real;
    }, message);
  };
  return { saved: status === 'later', toggle };
}
