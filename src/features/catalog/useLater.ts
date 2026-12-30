import { useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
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
import type { Recipe } from '../../shared/domain/types';
import { useSavedKind } from '../../shared/title';

const LATER = statusInfo('later');

/**
 * Кнопка «Напотом» карточки: кладёт запись в список, нажатая — убирает из него. Теги остаются,
 * и с ними запись стоит в каталоге без списка (`leaveList`).
 */
export function useLater(card: Card) {
  const services = useServices();
  const kindToSave = useSavedKind();
  // Нажата сразу, пока карточка топа спрашивает у TMDB тип; следующие нажатия ждут ответа.
  const [saving, setSaving] = useState(false);
  const { item, status } = card;
  const put = (recipe: Recipe) => {
    services.catalog.change(
      recipe,
      commitMessage.status(LATER.name, item.title),
    );
    services.notify(`«${item.title}» → ${LATER.name}`);
  };
  const toggle = async (e: MouseEvent<HTMLButtonElement>) => {
    if (saving) return;
    if (status === 'later') {
      const button = e.currentTarget;
      const was = itemOf(services.catalog.get().catalog, item.id);
      flushSync(() =>
        services.catalog.change(
          leaveList(item.id, LATER.key),
          commitMessage.leave(LATER.name, item.title),
        ),
      );
      // Промах возвращает второе нажатие. Но где показывают только своё, карточка ушла вместе с
      // кнопкой, и под курсором уже соседняя: там вернуть можно из тоста.
      const undo =
        was && !button.isConnected ? () => put(returnToList(was)) : undefined;
      services.notify(`«${item.title}» убрано из «${LATER.name}»`, undo);
      return;
    }
    setSaving(true);
    const kind = await kindToSave(card);
    put(setStatus(item, LATER.key, kind, new Date().toISOString()));
    setSaving(false);
  };
  return { saved: status === 'later' || saving, toggle };
}
