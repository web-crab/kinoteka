import { useState } from 'react';
import { useServices } from '../../app/context';
import type { Card } from '../../shared/domain/card';
import {
  commitMessage,
  leaveList,
  putBack,
  setStatus,
} from '../../shared/domain/catalog';
import type { Item } from '../../shared/domain/types';
import { statusInfo } from '../../shared/domain/labels';
import { useSavedKind } from '../../shared/title';

const LATER = statusInfo('later');

/**
 * Кнопка «Напотом» карточки: кладёт запись в список, нажатая — убирает из него. Теги остаются,
 * и с ними запись стоит в каталоге без списка (`leaveList`). Убрали и нажали снова — запись
 * возвращается как была (`putBack`), как и на её странице.
 */
export function useLater(card: Card) {
  const services = useServices();
  const kindToSave = useSavedKind();
  // Нажата сразу, пока карточка топа спрашивает у TMDB тип; следующие нажатия ждут ответа.
  const [saving, setSaving] = useState(false);
  // Запись, которую этой кнопкой убрали из списка.
  const [was, setWas] = useState<Item>();
  const { item, status } = card;
  const toggle = async () => {
    if (saving) return;
    if (status === 'later') {
      services.catalog.change(
        leaveList(item.id, LATER.key),
        commitMessage.leave(LATER.name, item.title),
      );
      setWas(item);
      services.notify(`«${item.title}» убрано из «${LATER.name}»`);
      return;
    }
    setSaving(true);
    const kind = await kindToSave(card);
    services.catalog.change(
      was && !status
        ? putBack(was)
        : setStatus(item, LATER.key, kind, new Date().toISOString()),
      commitMessage.status(LATER.name, item.title),
    );
    services.notify(`«${item.title}» теперь в «${LATER.name}»`);
    setSaving(false);
  };
  return { saved: status === 'later' || saving, toggle };
}
