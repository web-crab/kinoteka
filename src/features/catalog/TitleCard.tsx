import { useRef, useState } from 'react';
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

/** Поверх постера открытой сейчас записи и его плашек: тёмная вуаль. */
function Here() {
  return (
    <span className="absolute inset-0 z-[3] grid place-items-center rounded-xl bg-mauve-950/70" />
  );
}

/**
 * Карточка с постером — ссылка на окно записи; оно начинает грузиться по наведению, касанию
 * или фокусу. Рисует карточку, которую собрал `useCards`, всю сразу, без указателя (телевизор,
 * телефон): название; под ним годы и длина фильма или серии сериала («18 серий»), потом жанры;
 * на постере оценка и награда, место в топе и там, где список показывает списки, уголок со
 * списком записи или «Напотом» (`CardCorner`, рядом со ссылкой). Единственный её запрос —
 * «Эмми» сериала, когда карточка на экране (`useEmmy`).
 */
export function TitleCard(props: {
  card: Card;
  sizes: string;
  /** Запись открытого сейчас окна: приглушена, ничего не открывает. */
  current?: boolean;
  /** Открывается вместо открытого сейчас окна, на его шаге истории. */
  replace?: boolean;
  /**
   * Виденное (список не «Напотом») приглушено: в топе, фильмографии и «Похожем» ищут, что
   * ещё посмотреть. Указатель или фокус её зажигает.
   */
  dimSeen?: boolean;
  /** Карточка открывает запись: поиск запоминает, что открывали. */
  onOpen?(item: Item): void;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  // Теги вопроса «Убрать вместе с тегами?» на постере (`CardCorner`); null — вопроса нет.
  const [asking, setAsking] = useState<readonly string[] | null>(null);
  const seen = useSeen(ref);
  const card = useEmmy(props.card, seen);
  const { item, status } = card;
  // Запись могли убрать на другом устройстве, пока вопрос открыт: постер возвращается.
  if (asking && status !== 'later') setAsking(null);
  const dimmed =
    props.dimSeen && !props.current && status != null && status !== 'later';
  return (
    // Указатель на уголке не отпускает карточку под ним: оба в `group`. У открытой сейчас
    // записи наведения нет.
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
          // Открытая сейчас: приглушены название и строки под ним (рамка постера — последний
          // ребёнок, на ней своя вуаль).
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
        <span className={cx('-mt-0.5', LINE)}>{card.line}</span>{' '}
        <span className={cx('-mt-1', LINE)}>{card.genreLine}</span>{' '}
        {/* На экране первый, для чтения с экрана последний: название слышно раньше оценки. */}
        <CardFrame className={cx('-order-1', asking && 'question-behind')}>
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
      {!props.current && (
        <CardCorner card={card} asking={asking} onAsk={setAsking} />
      )}
    </div>
  );
}
