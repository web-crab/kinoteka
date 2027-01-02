import { useMatch } from '@tanstack/react-router';
import { Dices } from 'lucide-react';
import { useRef, useState } from 'react';
import { useCatalog } from '../../app/context';
import { useOpenTitle } from '../../app/pages';
import { roll } from '../../shared/domain/dice';
import { visibleItems } from '../../shared/domain/filters';
import { useFollowing } from '../../shared/following';
import { cx } from '../../shared/lib/cx';

/**
 * Кубик у логотипа: открывает страницу случайной записи из «Напотом», любого типа, не ту же
 * дважды подряд и не ту, чья страница уже открыта. Невышедшее не выпадает. Выпадать нечему —
 * кубика нет. Нажатый, он делает оборот. Второй такой же — на телефоне у названия фильма, который
 * он открыл: шапки там нет. Размер, цвет и подложка — в `className`.
 */
export function Dice(props: { className: string }) {
  const { catalog } = useCatalog();
  const open = useOpenTitle();
  const opened = useMatch({
    from: '/$media/$id',
    shouldThrow: false,
    select: ({ params: { media, id } }) => `${media}:${id}`,
  });
  const last = useRef<string>(undefined);
  // Сколько раз бросали: по обороту на бросок, и быстрый второй продолжает первый.
  const [rolls, setRolls] = useState(0);
  const { unreleased } = useFollowing();
  const items = visibleItems(catalog, { status: 'later' }).filter(
    (i) => i.id !== opened && !unreleased.has(i.id),
  );
  if (!items.length) return null;
  return (
    <button
      type="button"
      aria-label="Бросить кубик"
      title="Бросить кубик: что-нибудь из «Напотом»"
      className={cx('group/dice', props.className)}
      onClick={() => {
        const item = roll(items, Math.random, last.current);
        if (!item) return;
        last.current = item.id;
        setRolls((n) => n + 1);
        open(item, { dice: true });
      }}
    >
      <span
        className="motion-safe:transition-[rotate] motion-safe:duration-600"
        style={{ rotate: `${rolls * 360}deg` }}
      >
        <Dices
          aria-hidden="true"
          size={22}
          strokeWidth={2.2}
          className="group-hover/dice:scale-110 group-hover/dice:-rotate-[18deg] motion-safe:transition-transform motion-safe:duration-200"
        />
      </span>
    </button>
  );
}
