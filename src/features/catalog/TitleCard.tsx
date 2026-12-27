import { useState } from 'react';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { CARD_LINE, CARD_NAME } from '../../shared/ui/grid';
import { Poster } from '../../shared/ui/Poster';
import { CardFrame, PICTURE } from './CardFrame';
import { CardCorner } from './CardCorner';
import { PosterInfo } from './PosterInfo';

/** Строка под названием: пустая той же высоты, поэтому карточки ряда одинаковы. */
const LINE = cx('min-h-[1lh] truncate', CARD_LINE);

/**
 * Когда запись положили в «Напотом», на месте жанра. «Добавлено» — только на странице от
 * 1024 px: на узкой «Добавлено 11 месяцев назад» в карточку не входит, и остаётся сам срок.
 * Прописную букву ставит строка: первое слово зависит от ширины.
 */
function Ago(props: { children: string }) {
  return (
    <>
      <span className="hidden @min-[1024px]:inline">добавлено </span>
      <span className="text-mauve-200">{props.children}</span>
    </>
  );
}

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
 * жанры; на постере оценка, место в топе, награды и плашка новости, а там, где список показывает статусы, —
 * уголок со списком записи или «Напотом» (`CardCorner`, рядом со ссылкой). Своих
 * запросов нет.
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
   * ещё посмотреть. Под указателем и в фокусе светлеет. С новостью не приглушается.
   */
  dimSeen?: boolean;
  /** Зовётся, когда карточка открывает запись: поиск помнит, что открывали. */
  onOpen?(item: Item): void;
}) {
  const { card } = props;
  // На постере вопрос «Убрать вместе с тегами?» (`CardCorner`).
  const [asking, setAsking] = useState(false);
  const { item, status } = card;
  // Запись могли убрать на другом устройстве, пока вопрос открыт: постер возвращается.
  if (asking && status !== 'later') setAsking(false);
  const dimmed =
    props.dimSeen &&
    !props.current &&
    !card.news &&
    status != null &&
    status !== 'later';
  return (
    // Указатель на уголке оставляет карточку под собой: оба в `group`. У открытой записи
    // наведения нет.
    <div
      className={cx('group relative', props.current && 'pointer-events-none')}
    >
      <WindowLink
        to={titleTo(item)}
        item={item}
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
        <span className={cx('-mt-1', LINE)}>
          {/* Неувиденная новость светлее прочих строк, увиденная и дата — как они. */}
          {card.news?.tone === 'new' ? (
            <span className="text-mauve-100">{card.news.line}</span>
          ) : (
            card.news?.line || card.line
          )}
        </span>{' '}
        <span className={cx('-mt-1.5 first-letter:uppercase', LINE)}>
          {card.ago ? <Ago>{card.ago}</Ago> : card.genreLine}
        </span>{' '}
        {/* На экране первый, для программы чтения с экрана последний: название раньше оценки. */}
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
