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
 * возвращается как была (`returnToList`), как и на её странице.
 */
export function useLater(card: Card) {
  const services = useServices();
  const kindToSave = useSavedKind();
  // Нажата сразу, пока карточка топа спрашивает у TMDB тип; следующие нажатия ждут ответа.
  const [saving, setSaving] = useState(false);
  // Запись, которую этой кнопкой убрали из списка.
  const [gone, setGone] = useState<Item>();
  const { item, status } = card;
  const put = (recipe: Recipe) => {
    services.catalog.change(
      recipe,
      commitMessage.status(LATER.name, item.title),
    );
    services.notify(`«${item.title}» теперь в «${LATER.name}»`);
  };
  const toggle = async () => {
    if (saving) return;
    if (status === 'later') {
      const was = itemOf(services.catalog.get().catalog, item.id);
      services.catalog.change(
        leaveList(item.id, LATER.key),
        commitMessage.leave(LATER.name, item.title),
      );
      setGone(was);
      // Уголок лежит на ссылке, и промах по нему убирает запись сразу: вернуть можно здесь.
      services.notify(
        `«${item.title}» убрано из «${LATER.name}»`,
        was && {
          label: 'Вернуть',
          run: () => put(returnToList(was)),
        },
      );
      return;
    }
    if (gone && !status) {
      put(returnToList(gone));
      return;
    }
    setSaving(true);
    const kind = await kindToSave(card);
    put(setStatus(item, LATER.key, kind, new Date().toISOString()));
    setSaving(false);
  };
  return { saved: status === 'later' || saving, toggle };
}
