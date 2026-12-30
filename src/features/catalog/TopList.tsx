import {
  Link,
  useElementScrollRestoration,
  useLocation,
  useNavigate,
} from '@tanstack/react-router';
import { useDeferredValue, useEffect, useId, useRef, useState } from 'react';
import { TitleList } from '../../app/PageLinks';
import { useTop } from '../../shared/cards';
import { isSeen, type Card } from '../../shared/domain/card';
import {
  kindOf,
  orderOf,
  refineOf,
  withRefine,
  withUnseen,
  type ListSearch,
} from '../../shared/domain/place';
import {
  chipGroups,
  isRefined,
  NO_REFINE,
  refineCards,
  sortCards,
} from '../../shared/domain/refine';
import { WAY_OUT } from '../../shared/ui/buttonClass';
import { BlankClapper, EmptyScene } from '../../shared/ui/EmptyScene';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Chip } from '../../shared/ui/FilterChips';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { TabPanel } from '../../shared/ui/Tabs';
import { ListHead } from './ListHead';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;
const anchor = (card: Card) => `tmdb-${card.item.tmdb}`;

/**
 * «Топ-250» и чип «Не видел» с числом: сколько невиденных оставили фильтры. Он у названия, а не
 * в ряду фильтров: он о человеке, а не о фильме, и «Сбросить» его не снимает. Чип выше названия и
 * выступает из его строки, как «⋯» тега: страница под ним не сдвигается.
 */
function TopTitle(props: { search: ListSearch; left: number }) {
  const { search, left } = props;
  const navigate = useNavigate();
  const unseen = search.unseen === true;
  return (
    <div className="mb-5 flex items-center gap-3.5">
      <PlaceTitle name="Топ-250" className="mb-0!" />
      <div className="-my-2 flex flex-none @min-[1400px]:-my-[11px]">
        <Chip
          chip={{
            key: 'unseen',
            label: 'Не видел',
            count: left,
            selected: unseen,
          }}
          number={left}
          onToggle={() =>
            void navigate({
              to: '.',
              search: withUnseen(search, !unseen),
              replace: true,
            })
          }
        />
      </div>
    </div>
  );
}

/**
 * Ведёт к карточке, которую назвал адрес (`#tmdb-603`), и отдаёт ей фокус: пульт идёт от неё.
 * Роутер прокручивает сам, только если карточка уже нарисована, а по прямой ссылке и после
 * обновления топ приходит позже перехода. Один раз на шаг истории; «Назад» возвращает туда,
 * откуда ушли.
 */
function useNamed(target: string | undefined) {
  // Отрисовкой позже: в первой сетка ещё не измерила ряды, и карточка уехала бы из-под прокрутки.
  const id = useDeferredValue(target ?? null, null);
  const step = useLocation({ select: (l) => l.state.__TSR_key });
  const saved = useElementScrollRestoration({ getElement: () => window });
  // С чем пришли на шаг: дальше роутер запишет и ту прокрутку, что сделал сам.
  const [came, setCame] = useState({ step, back: Boolean(saved?.scrollY) });
  if (came.step !== step) setCame({ step, back: Boolean(saved?.scrollY) });
  const { back } = came;
  const named = useRef<HTMLDivElement>(null);
  const done = useRef<string>(undefined);
  useEffect(() => {
    const card = named.current;
    if (!id || !card || done.current === step) return;
    done.current = step;
    if (back && window.scrollY) return;
    card.scrollIntoView({ block: 'center' });
    card.querySelector('a')?.focus({ preventScroll: true });
  }, [id, step, back]);
  return named;
}

/**
 * 250 лучших типа или всех карточками, лучшие первыми, свои записи — со своим списком; тип
 * выбирают вкладками под названием, без чисел: в каждом по 250. Фильтры и порядок — как у
 * списка, но места они не меняют, «Не видел» — тоже. Номер карточки — её место здесь: во «Всё» фильм бывает 12-м,
 * а среди фильмов 40-м. Рисуются только ряды у экрана; у блока карточки id записи, и ряд того,
 * кого назвал адрес («# 118 в топе фильмов» со страницы фильма), нарисован всегда: к
 * нему ведёт `useNamed`. Топы приходят с памятью IMDb, её ждёт экран загрузки; до её первой
 * сборки их нет.
 */
export function TopList({ search }: { search: ListSearch }) {
  const kind = kindOf(search);
  const refine = refineOf(search);
  const ids = useId();
  const top = useTop(kind);
  // Все 250, а не те, что на экране: чипы считают каждую.
  const all = top.items.map(top.cardOf);
  const fresh = all.filter((card) => !isSeen(card));
  // Чипы считают то, что останется на странице: с «Не видел» — только невиденное.
  const pool = search.unseen ? fresh : all;
  const cards = sortCards(refineCards(pool, refine, kind), orderOf(search));
  const hash = useLocation({ select: (l) => l.hash });
  const target = cards.find((card) => anchor(card) === hash)?.item.id;
  const named = useNamed(target);
  let body;
  if (cards.length) {
    body = (
      <TitleList ids={cards.map(cardKey)}>
        <VirtualGrid
          items={cards}
          keyOf={cardKey}
          keep={target}
          className={GRID}
          render={(card) => (
            <div
              id={anchor(card)}
              ref={cardKey(card) === target ? named : undefined}
            >
              <TitleCard card={card} sizes={GRID_SIZES} dimSeen />
            </div>
          )}
        />
      </TitleList>
    );
  } else if (all.length) {
    // Ничего не осталось: снимает всё сразу, «Не видел» тоже.
    const refined = isRefined(refine);
    body = (
      <EmptyScene
        picture={<BlankClapper />}
        title={refined ? 'Ничего не нашлось' : 'Здесь всё просмотрено'}
      >
        <Link
          to="."
          search={withUnseen(withRefine(search, NO_REFINE), false)}
          replace
          className={WAY_OUT}
        >
          {refined ? 'Сбросить фильтры' : 'Показать все'}
        </Link>
      </EmptyScene>
    );
  } else if (top.missing) {
    body = (
      <EmptyState title="Топы ещё не собраны">
        Их раз в месяц собирает задача в репозитории с данными.
      </EmptyState>
    );
  }
  return (
    <>
      <ListHead
        ids={ids}
        row="top"
        title={
          all.length ? (
            <TopTitle
              search={search}
              left={refineCards(fresh, refine, kind).length}
            />
          ) : (
            <PlaceTitle name="Топ-250" />
          )
        }
        search={search}
        first="Лучшие"
        // Признаны здесь все: этого выбора у топа нет (`readTop`).
        groups={chipGroups(pool, refine, kind).filter((g) => g.key !== 'best')}
      />
      {/* Чип меняет сетку молча: программе чтения с экрана — сколько в ней осталось. */}
      <p aria-live="polite" className="sr-only">
        {all.length > 0 && `Показано: ${cards.length}`}
      </p>
      <TabPanel idPrefix={ids} tab={kind}>
        {body}
      </TabPanel>
    </>
  );
}
