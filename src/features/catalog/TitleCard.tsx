import { useRef } from 'react';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import { useEmmy } from '../../shared/cards';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useSeen } from '../../shared/lib/useSeen';
import { CARD_LINE, CARD_NAME } from '../../shared/ui/grid';
import { Poster } from '../../shared/ui/Poster';
import { CardFrame, PICTURE } from './CardFrame';
import { CardCorner } from './CardCorner';
import { PosterInfo } from './PosterInfo';

/** Строка под названием: пустая той же высоты, поэтому карточки ряда одинаковы. */
const LINE = cx('min-h-[1lh] truncate', CARD_LINE);

/** Тёмная вуаль на постере открытой сейчас записи, и на его плашках тоже. */
function Here() {
  return (
    <span className="absolute inset-0 z-[3] grid place-items-center rounded-xl bg-mauve-950/70" />
  );
}

/**
 * Карточка-постер, ссылка на окно записи; окно начинает грузиться от наведения, касания или
 * фокуса. Рисует карточку, готовую от `useCards`, всю сразу, без указателя (телевизор,
 * телефон): название, под ним годы с длиной фильма или числом серий («18 серий»), затем
 * жанры; на постере оценка, место в топе и награды, а там, где список показывает статусы, —
 * уголок со списком записи или «Напотом» (`CardCorner`, рядом со ссылкой). Свой запрос один:
 * «Эмми» сериала, когда карточка на виду (`useEmmy`).
 */
export function TitleCard(props: {
  card: Card;
  sizes: string;
  /** Запись открытого сейчас окна: приглушена, ничего не открывает. */
  current?: boolean;
  /** Открывается на месте открытого окна, на его шаге истории. */
  replace?: boolean;
  /**
   * Виденное (список не «Напотом») приглушено: в топе, фильмографии и «Похожем» ищут, что
   * ещё посмотреть. Под указателем и в фокусе светлеет.
   */
  dimSeen?: boolean;
  /** Зовётся, когда карточка открывает запись: поиск помнит, что открывали. */
  onOpen?(item: Item): void;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const seen = useSeen(ref);
  const card = useEmmy(props.card, seen);
  const { item, status } = card;
  const dimmed =
    props.dimSeen && !props.current && status != null && status !== 'later';
  return (
    // Указатель на уголке оставляет карточку под собой: оба в `group`. У открытой записи
    // наведения нет.
    <div
      className={cx('group relative', props.current && 'pointer-events-none')}
    >
      <WindowLink
        to={titleTo(item)}
        item={item}
        ref={ref}
        current={props.current}
        replace={props.replace}
        className={cx(
          'group relative flex flex-col gap-2 text-left outline-none',
          // Открытая запись: название и строки под ним приглушены (рамка постера — последний
          // ребёнок, на ней вуаль).
          props.current && '*:not-last:opacity-60',
          // Уголок рядом со ссылкой не гаснет: он называет список.
          dimmed &&
            'opacity-50 grayscale group-hover:opacity-100 group-hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0 motion-safe:transition-[opacity,filter]',
        )}
        onOpen={() => props.onOpen?.(item)}
      >
        {status && <span className="sr-only">{statusInfo(status).name}</span>}{' '}
        <span className={CARD_NAME}>{item.title}</span>{' '}
        <span className={cx('-mt-1', LINE)}>{card.line}</span>{' '}
        <span className={cx('-mt-1.5', LINE)}>{card.genreLine}</span>{' '}
        {/* На экране первый, для программы чтения с экрана последний: название раньше оценки. */}
        <CardFrame className="-order-1">
          <Poster
            item={item}
            sizes={props.sizes}
            className="isolate w-full"
            imgClassName={PICTURE}
          />
          <PosterInfo card={card} />
          {props.current && <Here />}
        </CardFrame>
      </WindowLink>
      {!props.current && <CardCorner card={card} />}
    </div>
  );
}
