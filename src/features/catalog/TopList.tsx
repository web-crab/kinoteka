import {
  Link,
  useElementScrollRestoration,
  useLocation,
  useNavigate,
} from '@tanstack/react-router';
import { useDeferredValue, useEffect, useId, useRef } from 'react';
import { TitleList } from '../../app/PageLinks';
import { useTop } from '../../shared/cards';
import { isSeen, type Card } from '../../shared/domain/card';
import {
  kindOf,
  orderOf,
  refineOf,
  type ListSearch,
  withRefine,
} from '../../shared/domain/place';
import {
  chipGroups,
  isRefined,
  NO_REFINE,
  refineCards,
  sortCards,
} from '../../shared/domain/refine';
import { useMemoryTrouble } from '../../shared/memory/queries';
import { WAY_OUT } from '../../shared/ui/buttonClass';
import { BlankClapper, EmptyScene } from '../../shared/ui/EmptyScene';
import { Chip } from '../../shared/ui/FilterChips';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { TabPanel } from '../../shared/ui/Tabs';
import { ListHead, NothingFound } from './ListHead';
import { MoreButton } from './MoreButton';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

/** Число коралловое, как счётчик у названия списка и «тека» логотипа. */
const TOP = (
  <>
    Топ-<span className="text-accent">250</span>
  </>
);

const cardKey = (card: Card) => card.item.id;
const anchor = (card: Card) => `tmdb-${card.item.tmdb}`;

/**
 * «Топ-250» и чип «Не просмотрено» с числом: сколько невиденных оставили фильтры. Он у названия, а не
 * в ряду фильтров: он о человеке, а не о фильме, и «Сбросить» его не снимает. Чип выше названия и
 * выступает из его строки, как «⋯» тега: страница под ним не сдвигается.
 */
function TopTitle(props: { search: ListSearch; left: number }) {
  const { search, left } = props;
  const navigate = useNavigate();
  return (
    <div className="mb-5 flex items-center gap-2 lg:gap-3.5">
      <PlaceTitle name={TOP} className="mb-0!" />
      <div className="flex h-0 flex-none items-center">
        <Chip
          chip={{
            key: 'unseen',
            label: 'Не просмотрено',
            count: left,
            selected: search.unseen === true,
          }}
          counted
          onToggle={() =>
            void navigate({
              to: '.',
              search: { ...search, unseen: search.unseen ? undefined : true },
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
  // Без `#` в адресе вести некуда: топ не рисуется заново на каждый переход.
  const step = useLocation({
    select: (l) => (l.hash ? l.state.__TSR_key : undefined),
  });
  const saved = useElementScrollRestoration({ getElement: () => window });
  const back = Boolean(saved?.scrollY);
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
 * Сетка топа. Отдельно от `TopList`: переход в адресе рисует заново её, а не считает все 250.
 */
function Cards({ cards }: { cards: readonly Card[] }) {
  const hash = useLocation({ select: (l) => l.hash });
  const target = cards.find((card) => anchor(card) === hash)?.item.id;
  const named = useNamed(target);
  return (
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
}

/**
 * 250 лучших типа или всех карточками, лучшие первыми, свои записи — со своим списком; тип
 * выбирают вкладками под названием, без чисел: в каждом по 250. Фильтры и порядок — как у
 * списка, но места они не меняют, «Не просмотрено» — тоже. Номер карточки — её место здесь: во «Всё»
 * фильм бывает 12-м, а среди фильмов 40-м. Рисуются только ряды у экрана; у блока карточки id
 * записи, и ряд того, кого назвал адрес («# 118 топ-250» со страницы фильма), нарисован
 * всегда: к нему ведёт `useNamed`. Топы приходят с памятью IMDb, её ждёт экран загрузки; на новом
 * устройстве без ответа GitHub их нет.
 */
export function TopList({ search }: { search: ListSearch }) {
  const kind = kindOf(search);
  const ids = useId();
  const top = useTop(kind);
  const trouble = useMemoryTrouble();
  const refine = refineOf(search);
  // Все 250, а не те, что на экране: чипы считают каждую.
  const all = top.items.map(top.cardOf);
  const fresh = all.filter((card) => !isSeen(card));
  // Чипы считают то, что останется на странице: с «Не просмотрено» — только невиденное.
  const pool = search.unseen ? fresh : all;
  const cards = sortCards(refineCards(pool, refine, kind), orderOf(search));
  let body;
  if (cards.length) {
    body = <Cards cards={cards} />;
  } else if (all.length) {
    // Ничего не осталось: снимает всё сразу, «Не просмотрено» тоже.
    const whole = { ...search, unseen: undefined };
    body = isRefined(refine) ? (
      <NothingFound search={withRefine(whole, NO_REFINE)} />
    ) : (
      <EmptyScene
        picture={<BlankClapper />}
        title="Топ кончился"
        note="Обновится в начале месяца"
      >
        <Link to="." search={whole} replace className={WAY_OUT}>
          Показать все
        </Link>
      </EmptyScene>
    );
  } else if (trouble) {
    body = (
      <MoreButton
        busy={trouble.busy}
        failed="Топ задерживается"
        onClick={trouble.retry}
        apart={false}
      />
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
            <PlaceTitle name={TOP} />
          )
        }
        search={search}
        first="Лучшие"
        // «Топ и премии» у топа нет: в топе здесь все (`readTop`).
        groups={chipGroups(pool, refine, kind).filter((g) => g.key !== 'best')}
        shown={all.length ? cards.length : undefined}
      />
      <TabPanel idPrefix={ids} tab={kind}>
        {body}
      </TabPanel>
    </>
  );
}
