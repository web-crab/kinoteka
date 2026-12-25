import type { Services } from '../../app/services';
import { commitMessage, removeItem } from '../../shared/domain/catalog';
import { statusInfo } from '../../shared/domain/labels';
import type { Item } from '../../shared/domain/types';

/** Убирает запись «Напотом» из каталога: без тегов — сразу из уголка, с ними — из вопроса. */
export function removeLater(services: Services, item: Item) {
  services.catalog.change(
    removeItem(item.id),
    commitMessage.remove(item.title),
  );
  services.notify(`«${item.title}» убрано из «${statusInfo('later').name}»`);
}
