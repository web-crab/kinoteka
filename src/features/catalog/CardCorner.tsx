import { Bookmark } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { ON_PICTURE_EDGE, ON_PICTURE_SHADOW } from '../../shared/ui/plate';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { useLater } from './useLater';

/**
 * Квадрат в правом верхнем углу постера: левый нижний угол скруглён как у постера, правый
 * верхний — тоже (светлый край внутри идёт по его дуге). 36 px: значок стоит на
 * строке цифр оценки и так же далеко от угла. На широкой странице 44 px, вслед за плашками.
 */
const CORNER = cx(
  'absolute top-0 right-0 grid size-9 place-items-center rounded-tr-xl rounded-bl-xl tv:size-11 tv:[&>svg]:size-6',
  ON_PICTURE_SHADOW,
);

const LATER = statusInfo('later');

/**
 * Правый верхний угол постера карточки там, где список показывает списки. Записи нет в
 * каталоге — уголок предлагает «Напотом»: щелчок или касание сохраняет её, не открывая окна.
 * Запись в «Напотом» показывает его нажатым, второе нажатие убирает её из списка, теги
 * остаются.
 * Другой список — только метка (нажатие открывает окно, как везде на постере): под указателем
 * светлеет кнопка, а метка нет. Не внутри
 * ссылки карточки: кнопка в ссылке для чтения с экрана не кнопка. Лежит над постером в
 * коробке его размера, которая поддаётся под нажатием вместе с ним.
 */
export function CardCorner(props: { card: Card }) {
  const { card } = props;
  const { item, status } = card;
  const { saved, toggle } = useLater(card);
  if (status === undefined) return null;
  return (
    <span
      data-corner
      className="pointer-events-none absolute inset-x-0 top-0 z-[1] aspect-[2/3] overflow-hidden rounded-xl motion-safe:transition-[scale] motion-safe:duration-200 group-active:scale-[0.99]"
    >
      {status === null || saved ? (
        <button
          type="button"
          // Стрелки пульта и Tab его обходят: пространственная навигация браузера при любой
          // стрелке берёт сперва кнопку внутри карточки в фокусе, и каждая карточка стоила бы
          // двух нажатий. С пультом — списки в окне.
          tabIndex={-1}
          aria-pressed={saved}
          aria-label={`${LATER.name}: ${item.title}`}
          title={saved ? `Убрать из «${LATER.name}»` : `В «${LATER.name}»`}
          onClick={toggle}
          className={cx(
            CORNER,
            // Палец промахнулся бы мимо 36 px и открыл страницу: касание ловит 44.
            'pointer-events-auto origin-top-right pointer-coarse:before:absolute pointer-coarse:before:top-0 pointer-coarse:before:right-0 pointer-coarse:before:size-11 motion-safe:transition-transform active:scale-[0.94]',
            saved
              ? 'bg-(--list) text-mauve-950 hover:bg-[color-mix(in_srgb,var(--list)_80%,white)]'
              : cx(
                  'bg-mauve-950/85 text-mauve-50 hover:bg-mauve-800',
                  ON_PICTURE_EDGE,
                ),
          )}
          style={{ '--list': LATER.color } as CSSProperties}
        >
          {saved ? (
            <StatusIcon status="later" size={18} solid />
          ) : (
            <Bookmark
              aria-hidden="true"
              size={18}
              strokeWidth={2.2}
              className="flex-none"
            />
          )}
        </button>
      ) : (
        // Для чтения с экрана список называет ссылка карточки.
        <span
          aria-hidden="true"
          className={cx(CORNER, 'text-mauve-950')}
          style={{ background: statusInfo(status).color }}
        >
          <StatusIcon
            status={status}
            size={18}
            solid
            on={statusInfo(status).color}
          />
        </span>
      )}
    </span>
  );
}
