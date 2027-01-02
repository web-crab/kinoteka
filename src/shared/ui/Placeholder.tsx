import type { Kind } from '../domain/types';
import { cx } from '../lib/cx';
import type { Sex } from '../tmdb/map';
import cartoon from './placeholders/cartoon.svg';
import film from './placeholders/film.svg';
import man from './placeholders/man.svg';
import person from './placeholders/person.svg';
import series from './placeholders/series.svg';
import woman from './placeholders/woman.svg';

const PICTURES: Record<Kind | Sex | 'person', string> = {
  film,
  series,
  cartoon,
  animseries: cartoon,
  man,
  woman,
  person,
};

/**
 * Рисунок 2:3 на месте постера или фото, которых нет или которые не загрузились: по типу
 * записи или по полу человека (`person` — пол неизвестен). Лежит в сборке, ничего не грузит.
 */
export function Placeholder(props: {
  of: keyof typeof PICTURES;
  className?: string;
}) {
  return (
    <img
      src={PICTURES[props.of]}
      alt=""
      draggable={false}
      data-placeholder={props.of}
      className={cx('absolute inset-0 size-full object-cover', props.className)}
    />
  );
}
