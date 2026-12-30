import { Bookmark } from 'lucide-react';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { useLater } from './useLater';

/** Тень того, что лежит на постере: плашек и уголка. */
export const ON_POSTER_SHADOW = 'shadow-[0_2px_8px_rgb(0_0_0/0.45)]';

/** Светлый, едва заметный край внутри тёмной плашки: так её видно на тёмном постере. */
export const ON_POSTER_EDGE = 'ring-1 ring-mauve-50/8 ring-inset';

/**
 * Квадрат в правом верхнем углу постера: левый нижний угол скруглён как у плашки, правый
 * верхний — как у постера (светлый край внутри идёт по его дуге). 34 px: значок стоит на
 * строке цифр оценки и так же далеко от угла. На широкой странице 44 px, вслед за плашками.
 */
const CORNER = cx(
  'absolute top-0 right-0 grid size-[34px] place-items-center rounded-tr-xl rounded-bl-[11px] @min-[1400px]:size-11 @min-[1400px]:rounded-bl-[14px] @min-[1400px]:[&>svg]:size-[23px]',
  ON_POSTER_SHADOW,
);

const LATER = statusInfo('later');

/**
 * Правый верхний угол постера карточки там, где список показывает списки. Записи нет в
 * каталоге — уголок предлагает «Напотом»: щелчок или касание сохраняет её, не открывая окна.
 * Запись в «Напотом» показывает его нажатым, второе нажатие убирает её из списка, теги
 * остаются.
 * Другой список — только метка (нажатие открывает окно, как везде на постере). Не внутри
 * ссылки карточки: кнопка в ссылке для чтения с экрана не кнопка. Лежит над постером в
 * коробке его размера, которая поддаётся под нажатием вместе с ним.
 */
export function CardCorner(props: { card: Card }) {
  const { card } = props;
  const { item, status } = card;
  const { saved, toggle } = useLater(card);
  if (status === undefined) return null;
  return (
    <span className="pointer-events-none absolute inset-x-0 top-0 z-[1] aspect-[2/3] overflow-hidden rounded-xl transition-[scale] duration-200 ease-in-out group-active:scale-[0.99]">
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
            // Палец промахнулся бы мимо 34 px и открыл страницу: касание ловит 44.
            'pointer-events-auto origin-top-right pointer-coarse:before:absolute pointer-coarse:before:top-0 pointer-coarse:before:right-0 pointer-coarse:before:size-11 pointer-coarse:before:content-[""] motion-safe:transition-transform active:scale-95',
            saved
              ? 'text-mauve-950'
              : cx('bg-mauve-950/85 text-mauve-50', ON_POSTER_EDGE),
          )}
          style={saved ? { background: LATER.color } : undefined}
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
