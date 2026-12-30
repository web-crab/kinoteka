import { useState } from 'react';
import { useServices } from '../../app/context';
import type { Card } from '../../shared/domain/card';
import {
  commitMessage,
  leaveList,
  returnToList,
  setStatus,
} from '../../shared/domain/catalog';
import { statusInfo } from '../../shared/domain/labels';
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
  const toggle = async () => {
    if (saving) return;
    if (status === 'later') {
      const was = services.catalog
        .get()
        .catalog.items.find((i) => i.id === item.id);
      services.catalog.change(
        leaveList(item.id, LATER.key),
        commitMessage.leave(LATER.name, item.title),
      );
      // Уголок лежит на ссылке, и промах по нему убирает запись сразу: вернуть можно здесь.
      services.notify(
        `«${item.title}» убрано из «${LATER.name}»`,
        was && {
          label: 'Вернуть',
          run: () => {
            services.catalog.change(
              returnToList(was),
              commitMessage.status(LATER.name, item.title),
            );
            services.notify(`«${item.title}» → ${LATER.name}`);
          },
        },
      );
      return;
    }
    setSaving(true);
    const kind = await kindToSave(card);
    services.catalog.change(
      setStatus(item, LATER.key, kind, new Date().toISOString()),
      commitMessage.status(LATER.name, item.title),
    );
    services.notify(`«${item.title}» → ${LATER.name}`);
    setSaving(false);
  };
  return { saved: status === 'later' || saving, toggle };
}
