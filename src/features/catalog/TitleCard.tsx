import { useRef } from 'react';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import { useEmmy } from '../../shared/cards';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useSeen } from '../../shared/lib/useSeen';
import { Poster } from '../../shared/ui/Poster';
import { CardFrame, PICTURE } from './CardFrame';
import { CardCorner } from './CardCorner';
import { PosterInfo } from './PosterInfo';

/** Строка под названием: пустая той же высоты, чтобы карточки ряда были одного роста. */
const LINE = 'min-h-[1lh] truncate text-[13px] leading-tight text-mauve-400';

/** Тёмная вуаль поверх постера открытой сейчас записи, и поверх его плашек. */
function Here() {
  return (
    <span className="absolute inset-0 z-[3] grid place-items-center rounded-xl bg-mauve-950/70" />
  );
}

/**
 * Карточка с постером — ссылка на окно записи; оно грузится заранее при наведении, касании
 * и фокусе. Рисует карточку, собранную `useCards`, целиком и без указателя (телевизор,
 * телефон): название; под ним годы с длиной фильма или числом серий сериала («18 серий»),
 * затем жанры; на постере оценка и награда, место в топе, плашка новости, а там, где список
 * показывает статусы, уголок со списком записи или «Напотом» (`CardCorner`, рядом со
 * ссылкой). Единственный её запрос — «Эмми» сериала, когда карточка видна (`useEmmy`).
 */
export function TitleCard(props: {
  card: Card;
  sizes: string;
  /** Запись открытого сейчас окна: приглушена и ничего не открывает. */
  current?: boolean;
  /** Открывается на месте открытого окна, на его шаге истории. */
  replace?: boolean;
  /**
   * Виденное (список не «Напотом») приглушено: топ, фильмографию и «Похожее» читают ради
   * того, что ещё смотреть. Указатель или фокус его подсвечивают. С новостью не приглушается.
   */
  dimSeen?: boolean;
  /** Зовётся, когда карточка открывает запись: поиск запоминает открытое. */
  onOpen?(item: Item): void;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const seen = useSeen(ref);
  const card = useEmmy(props.card, seen);
  const { item, status } = card;
  const dimmed =
    props.dimSeen &&
    !props.current &&
    !card.news &&
    status != null &&
    status !== 'later';
  return (
    // Указатель над уголком держит карточку под ним: оба в `group`. У открытой записи
    // ховера нет.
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
          'group relative flex flex-col gap-1.5 text-left outline-none',
          // Открытая запись: название и строки под ним приглушены (рамка постера — последний
          // ребёнок, на ней вуаль «здесь»).
          props.current && '*:not-last:opacity-60',
          // Уголок рядом со ссылкой не гаснет: он называет список.
          dimmed &&
            'opacity-50 grayscale group-hover:opacity-100 group-hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0 motion-safe:transition-[opacity,filter]',
        )}
        onOpen={() => props.onOpen?.(item)}
      >
        {status && <span className="sr-only">{statusInfo(status).name}</span>}{' '}
        <span className="truncate text-sm leading-tight font-semibold">
          {item.title}
        </span>{' '}
        <span className={cx('-mt-0.5', LINE)}>
          {card.news?.line || card.line}
        </span>{' '}
        <span className={cx('-mt-1', LINE)}>{card.genreLine}</span>{' '}
        {/* На экране первым, для чтения с экрана последним: название слышно раньше оценки. */}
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
