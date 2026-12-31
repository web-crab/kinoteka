import { TitleLink } from '../../app/PageLinks';
import { AWARD_NAMES, type PersonAward } from '../../shared/domain/awards';
import type { Item } from '../../shared/domain/types';
import { Wreath } from '../../shared/ui/Laurels';
import { Poster } from '../../shared/ui/Poster';

/** Категория внутри фразы: «Женская роль» → «женская роль», а «ТВ-фильм» как есть. */
const inside = (category: string) =>
  category.replace(/^[А-ЯЁ](?=[а-яё])/, (letter) => letter.toLowerCase());

/**
 * «Оскар», «Эмми» или «Глобус» человека: постер работы (из его же титров, иначе заглушка), награда и
 * год, категория до двух строк («Номинация: женская роль»), под ней название работы в одну: на
 * телефоне постер мал, и название на нём не прочесть.
 * Ссылка на работу, если у неё есть номер TMDB, иначе просто текст, но стрелки останавливаются и
 * на нём: иначе с клавиатуры лента до такой карточки не доехала бы. На компьютере
 * карточка высотой с ленту: постер растёт вместе с ней, категория — до трёх строк.
 */
export function AwardCard(props: {
  award: PersonAward;
  /** Запись работы из титров человека (`usePersonAwards`). */
  item: Item | undefined;
  /** Остановка Tab: одна на ленту, дальше по ней ходят стрелки. */
  stop: boolean;
}) {
  const { award, item } = props;
  const work = award.work;
  const body = (
    <>
      <span className="flex min-w-0 flex-col gap-1 lg:w-48 lg:flex-none tv:w-60">
        <span
          className={`flex items-center gap-1.5 text-[13px] font-semibold tv:text-base whitespace-nowrap ${award.won ? 'text-mauve-50' : 'text-mauve-200'}`}
        >
          <Wreath nomination={!award.won} />
          {AWARD_NAMES[award.name]}{' '}
          <span className="font-medium text-mauve-400">{award.year}</span>
        </span>{' '}
        <span className="line-clamp-2 text-sm leading-snug lg:line-clamp-3 tv:text-lg tv:leading-snug">
          {award.won ? (
            award.category
          ) : (
            <>
              <span className="text-mauve-400">Номинация:</span>{' '}
              {inside(award.category)}
            </>
          )}
        </span>{' '}
        {item && (
          <span className="truncate text-[13px] leading-snug font-medium text-mauve-400 tv:text-base tv:leading-snug">
            {item.title}
          </span>
        )}
      </span>
      {/* На экране первый, для программы чтения с экрана и в тексте — последний. */}
      <Poster
        item={
          item ?? {
            poster: '',
            kind: work?.media === 'tv' ? 'series' : 'film',
          }
        }
        // Ширина постера идёт от высоты ленты и на компьютере меняется с экраном: от 68 px
        // примерно до 270. `auto` — браузер измеряет её сам, число — для тех, кто не умеет.
        sizes="auto, (min-width: 1024px) 160px, 56px"
        // Ширина — две трети высоты ленты (`cqh`) без полей карточки: сам Safari по высоте
        // растянутого постера её не считает, и она выходила нулевой.
        className="-order-1 w-14 flex-none self-start rounded-lg! lg:w-[calc((100cqh-20px)*2/3)] lg:self-stretch"
      />
    </>
  );
  const tabIndex = props.stop ? 0 : -1;
  const box =
    'flex w-[280px] flex-none gap-3 rounded-xl bg-mauve-900 p-2.5 text-left lg:w-auto';
  return (
    <li className="flex flex-none">
      {work ? (
        <TitleLink
          title={work}
          item={item}
          tabIndex={tabIndex}
          className={`${box} active:scale-[0.99] motion-safe:transition-transform`}
        >
          {body}
        </TitleLink>
      ) : (
        <div tabIndex={tabIndex} className={box}>
          {body}
        </div>
      )}
    </li>
  );
}
