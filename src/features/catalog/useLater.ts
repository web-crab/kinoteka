import { useState } from 'react';
import { useServices } from '../../app/context';
import type { Card } from '../../shared/domain/card';
import { commitMessage, itemOf, setStatus } from '../../shared/domain/catalog';
import { statusInfo } from '../../shared/domain/labels';
import { useSavedKind } from '../../shared/title';
import { removeLater } from './removeLater';

const LATER = statusInfo('later');

/**
 * Кнопка «Напотом» карточки: кладёт запись в список, нажатая — убирает. Теги пропали бы
 * вместе с записью, поэтому с ними она не убирает, а зовёт `ask`: спрашивает тот, чья кнопка.
 */
export function useLater(card: Card, ask: () => void) {
  const services = useServices();
  const kindToSave = useSavedKind();
  // Нажата сразу, пока карточка топа спрашивает у TMDB тип; следующие нажатия ждут ответа.
  const [saving, setSaving] = useState(false);
  const { item, status } = card;
  const toggle = async () => {
    if (saving) return;
    if (status === 'later') {
      // Теги знает каталог: у карточки из поиска или топа запись без них.
      const { tags } = itemOf(services.catalog.get().catalog, item.id) ?? {};
      if (tags?.length) ask();
      else removeLater(services, item);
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
