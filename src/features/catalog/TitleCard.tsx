import { memo } from 'react';
import { TitleLink } from '../../app/PageLinks';
import { isSeen, type Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { CARD_LINE, CARD_NAME, GRID } from '../../shared/ui/grid';
import { Poster } from '../../shared/ui/Poster';
import { CardFrame, PICTURE } from './CardFrame';
import { CardCorner } from './CardCorner';
import { PosterInfo } from './PosterInfo';

/** Строка под названием: пустая той же высоты, поэтому карточки ряда одинаковы. */
const LINE = cx('min-h-[1lh] truncate', CARD_LINE);
const COLUMN = 'flex flex-col gap-2';
const YEARS = cx('-mt-1', LINE);
const GENRES = cx('-mt-1.5', LINE);
/**
 * Приглушение виденного — на строках подписи и внутри рамки постера, а не на всей ссылке: у
 * рамки свой слой (нажатие, `index.css`), и фильтр вокруг слоя видеокарта считала бы заново на
 * каждом кадре прокрутки, отдельно для каждой карточки.
 */
const DIMMED =
  'opacity-50 grayscale group-hover:opacity-100 group-hover:grayscale-0 group-focus-visible:opacity-100 group-focus-visible:grayscale-0 motion-safe:transition-[opacity,filter]';
/** Подпись виденного гаснет слабее постера: наполовину год и жанр не прочесть (контраст 2,7). */
const DIMMED_TEXT =
  'opacity-75 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity';

/**
 * Заготовка карточки: тихий постер, а место подписи пустое, но той же высоты, поэтому карточка
 * встаёт точно на неё.
 */
function TitleCardBlank() {
  return (
    <span className={COLUMN}>
      <span className="aspect-[2/3] rounded-xl bg-mauve-900" />
      <span className={CARD_NAME}>&nbsp;</span>
      <span className={YEARS} />
      <span className={GENRES} />
    </span>
  );
}

/**
 * Сетка заготовок: сколько карточек видно под шапкой на любом экране. Мигает вся разом
 * (`className`), одним слоем, а не каждая карточка своим.
 */
export function CardsBlank(props: { className?: string }) {
  return (
    <div aria-hidden="true" className={cx(GRID, props.className)}>
      {Array.from({ length: 10 }, (_, i) => (
        <TitleCardBlank key={i} />
      ))}
    </div>
  );
}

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
 * Карточка-постер, ссылка на страницу записи; она начинает грузиться от наведения, касания или
 * фокуса. Рисует карточку, готовую от `useCards`, всю сразу, без указателя (телевизор,
 * телефон): название, под ним годы с длиной фильма или числом серий («18 серий»), затем
 * жанры; на постере оценка, место в топе, награды, а там, где список показывает статусы, —
 * уголок со списком записи или «Напотом» (`CardCorner`, рядом со ссылкой). Своих
 * запросов нет. `memo`: ряд сетки рисуется заново со всем списком, а его карточки — те же.
 */
export const TitleCard = memo(function TitleCard(props: {
  card: Card;
  sizes: string;
  /** Запись открытой сейчас страницы: приглушена, ничего не открывает. */
  current?: boolean;
  /** Открывается на месте открытой страницы, на её шаге истории. */
  replace?: boolean;
  /**
   * Виденное (список не «Напотом») приглушено: в топе, фильмографии и «Похожих» ищут, что
   * ещё посмотреть. Под указателем и в фокусе светлеет. С новостью не приглушается.
   */
  dimSeen?: boolean;
}) {
  const { card } = props;
  const { item, status } = card;
  const dimmed = props.dimSeen && !props.current && isSeen(card) ? DIMMED : '';
  // Подпись: у открытой записи приглушена (на постере вуаль), у виденной — слабее постера.
  const faded = props.current ? 'opacity-75' : dimmed && DIMMED_TEXT;
  return (
    // Указатель на уголке оставляет карточку под собой: оба в `group`. У открытой записи
    // наведения нет.
    <div
      className={cx('group relative', props.current && 'pointer-events-none')}
    >
      <TitleLink
        title={item}
        item={item}
        current={props.current}
        replace={props.replace}
        className={cx('group relative text-left outline-none', COLUMN)}
      >
        {status && <span className="sr-only">{statusInfo(status).name}</span>}{' '}
        <span title={item.title} className={cx(CARD_NAME, faded)}>
          {card.part && card.part !== item.title ? (
            <>
              <span className="sr-only">{item.title}</span>
              <span aria-hidden="true">{card.part}</span>
            </>
          ) : (
            item.title
          )}
        </span>{' '}
        <span className={cx(card.news && 'font-medium', YEARS, faded)}>
          {/* Коралловая — новость, которую ещё не видели; чтению с экрана это говорит слово. */}
          {card.news?.badge ? (
            <span className="text-accent">
              <span className="sr-only">Новое: </span>
              {card.news.line}
            </span>
          ) : (
            card.news?.line || card.line
          )}
        </span>{' '}
        {card.part === undefined && (
          <span
            className={cx(card.ago && 'first-letter:uppercase', GENRES, faded)}
          >
            {card.ago ? (
              <Ago>{card.ago}</Ago>
            ) : card.when === undefined ? (
              card.genreLine
            ) : (
              <span className="text-mauve-200">{card.when}</span>
            )}
          </span>
        )}{' '}
        {/* На экране первый, для программы чтения с экрана последний: название раньше оценки. */}
        <CardFrame
          className="-order-1"
          // Уголок рядом со ссылкой не гаснет: он называет список.
          inner={props.dimSeen === undefined ? undefined : dimmed}
        >
          <Poster
            item={item}
            sizes={props.sizes}
            className="isolate w-full"
            imgClassName={PICTURE}
          />
          <PosterInfo card={card} />
          {props.current && <Here />}
        </CardFrame>
      </TitleLink>
      {!props.current && <CardCorner card={card} />}
    </div>
  );
});
