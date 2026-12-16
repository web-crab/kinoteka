// TEMPORARY, dev server only: three header layouts to compare with the current one.
import { Check, Search, Settings, SlidersHorizontal, X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { useCatalog, useServices, useViewState } from '../app/context';
import { Logo } from '../app/Logo';
import { useSheetNav } from '../app/nav';
import { CatalogSection } from '../features/catalog/CatalogScreen';
import { KindTabs } from '../features/catalog/KindTabs';
import { SearchResults } from '../features/catalog/SearchResults';
import { StatusTabs } from '../features/catalog/StatusTabs';
import { TagFilter } from '../features/catalog/TagFilter';
import { countByStatus, tagFacets } from '../shared/domain/filters';
import { KIND_FILTERS, STATUSES, statusInfo } from '../shared/domain/labels';
import type { Status } from '../shared/domain/types';
import { cx } from '../shared/lib/cx';
import { StatusIcon } from '../shared/ui/StatusIcon';

type Props = { q: string; onQ(q: string): void };

const HEADER =
  'sticky top-0 z-10 border-b border-mauve-800 bg-mauve-950/92 backdrop-blur-md';

function SearchField(props: Props & { className?: string }) {
  return (
    <div className={cx('relative', props.className)}>
      <Search
        aria-hidden="true"
        size={18}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mauve-400"
      />
      <input
        type="search"
        aria-label="Поиск"
        placeholder="Найти фильм"
        autoComplete="off"
        enterKeyHint="search"
        value={props.q}
        onChange={(e) => props.onQ(e.target.value)}
        className="h-10 w-full rounded-xl border border-mauve-800 bg-mauve-900 pr-10 pl-10 text-base [&::-webkit-search-cancel-button]:appearance-none"
      />
      {props.q && (
        <button
          type="button"
          aria-label="Очистить"
          onClick={() => props.onQ('')}
          className="absolute top-0 right-0 grid size-10 place-items-center rounded-xl text-mauve-400 hover:text-mauve-100"
        >
          <X aria-hidden="true" size={18} />
        </button>
      )}
    </div>
  );
}

function SettingsButton() {
  const nav = useSheetNav();
  return (
    <button
      type="button"
      aria-label="Настройки"
      className="grid size-10 flex-none place-items-center rounded-xl text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100 active:scale-[0.94] motion-safe:transition-transform"
      onClick={() => nav.open('/settings')}
    >
      <Settings aria-hidden="true" size={20} />
    </button>
  );
}

function FakeBadge(props: { className?: string }) {
  const { backend } = useServices();
  if (backend.mode !== 'fake') return null;
  return (
    <span
      className={cx(
        'rounded-full bg-mauve-800 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-mauve-300',
        props.className,
      )}
    >
      Тестовые данные
    </span>
  );
}

function SyncText(props: { className?: string }) {
  const { sync } = useCatalog();
  return (
    <span
      className={cx(
        'text-[13px] whitespace-nowrap text-mauve-400',
        props.className,
      )}
    >
      {sync}
    </span>
  );
}

function useHasTags() {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  return tagFacets(catalog, view).length > 0;
}

/** Logo, search and settings in one line. */
function TopBar(props: Props) {
  return (
    <div className="flex h-16 items-center gap-3">
      <Logo />
      <FakeBadge className="hidden md:inline" />
      <SearchField
        {...props}
        className="mx-auto w-full max-w-[520px] min-w-0 flex-1"
      />
      <SyncText className="hidden lg:inline" />
      <SettingsButton />
    </div>
  );
}

/** Type and tags in one scrolling line, split by a thin rule. */
function KindsAndTags(props: { searching: boolean }) {
  const hasTags = useHasTags();
  return (
    <div className="flex items-start gap-2 overflow-x-auto [scrollbar-width:none]">
      <div className="flex-none">
        <KindTabs />
      </div>
      {!props.searching && hasTags && (
        <>
          <span className="mt-1.5 h-[22px] w-px flex-none bg-mauve-800" />
          <div className="flex-none">
            <TagFilter />
          </div>
        </>
      )}
    </div>
  );
}

function Content(props: Props) {
  return (
    <main className="mx-auto max-w-[1240px] px-4 pt-4 pb-20">
      {props.q ? <SearchResults q={props.q} /> : <CatalogSection />}
    </main>
  );
}

/** 1. Logo · search · settings; statuses with type on the right; tags under them. */
export function TwoRowsLayout(props: Props) {
  const searching = props.q !== '';
  const hasTags = useHasTags();
  return (
    <>
      <header className={HEADER}>
        <div className="mx-auto max-w-[1240px] px-4">
          <TopBar {...props} />
          <div className="flex items-center gap-6">
            <div className="min-w-0 flex-1">
              <StatusTabs searching={searching} onPick={() => props.onQ('')} />
            </div>
            <div className="hidden flex-none lg:block">
              <KindTabs />
            </div>
          </div>
          <div className="lg:hidden">
            <KindsAndTags searching={searching} />
          </div>
          {!searching && hasTags && (
            <div className="hidden lg:block">
              <TagFilter />
            </div>
          )}
        </div>
      </header>
      <Content {...props} />
    </>
  );
}

function ActiveChip(props: { label: string; onRemove(): void }) {
  return (
    <button
      type="button"
      onClick={props.onRemove}
      aria-label={`Убрать фильтр «${props.label}»`}
      className="flex h-[30px] flex-none items-center gap-1 rounded-full bg-accent/20 pr-2 pl-3 text-[13px] font-semibold text-accent"
    >
      {props.label}
      <X aria-hidden="true" size={14} />
    </button>
  );
}

/** 2. Logo · search · settings; statuses, and type with tags behind one «Фильтр» button. */
export function FilterMenuLayout(props: Props) {
  const searching = props.q !== '';
  const [view, setView] = useViewState();
  const hasTags = useHasTags();
  const panelRef = useRef<HTMLDivElement>(null);
  const kindName = KIND_FILTERS.find(([kd]) => kd === view.kd)?.[1] ?? '';
  const tags = searching ? [] : view.tg;
  const active = (view.kd !== 'all' ? 1 : 0) + tags.length;

  const place = (button: HTMLElement) => {
    const panel = panelRef.current;
    if (!panel) return;
    const r = button.getBoundingClientRect();
    Object.assign(panel.style, {
      top: `${r.bottom + 8}px`,
      right: `${Math.max(12, innerWidth - r.right)}px`,
      left: 'auto',
      bottom: 'auto',
    });
  };

  return (
    <>
      <header className={HEADER}>
        <div className="mx-auto max-w-[1240px] px-4">
          <TopBar {...props} />
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <StatusTabs searching={searching} onPick={() => props.onQ('')} />
            </div>
            <div className="flex flex-none items-center gap-1.5 pb-2.5">
              <div className="hidden items-center gap-1.5 md:flex">
                {view.kd !== 'all' && (
                  <ActiveChip
                    label={kindName}
                    onRemove={() => setView((v) => ({ ...v, kd: 'all' }))}
                  />
                )}
                {tags.map((t) => (
                  <ActiveChip
                    key={t}
                    label={t}
                    onRemove={() =>
                      setView((v) => ({
                        ...v,
                        tg: v.tg.filter((x) => x !== t),
                      }))
                    }
                  />
                ))}
              </div>
              <button
                type="button"
                popoverTarget="dev-filter"
                onClick={(e) => place(e.currentTarget)}
                className="flex h-[38px] items-center gap-2 rounded-full border border-mauve-800 bg-mauve-900 px-3.5 text-sm font-semibold active:scale-[0.97] motion-safe:transition-transform"
              >
                <SlidersHorizontal aria-hidden="true" size={16} />
                <span className="max-sm:hidden">Фильтр</span>
                {active > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-accent text-xs text-mauve-950">
                    {active}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>
      <div
        id="dev-filter"
        popover="auto"
        ref={panelRef}
        className="m-0 w-[min(540px,calc(100vw-24px))] rounded-2xl border border-mauve-800 bg-mauve-900 p-4 text-mauve-100 shadow-2xl shadow-black/60"
      >
        <p className="m-0 mb-2 text-xs font-semibold tracking-wide text-mauve-400 uppercase">
          Тип
        </p>
        <KindTabs />
        <p className="m-0 mt-2 mb-2 text-xs font-semibold tracking-wide text-mauve-400 uppercase">
          Теги
        </p>
        {searching ? (
          <p className="m-0 text-sm text-mauve-400">
            Во время поиска теги не действуют.
          </p>
        ) : hasTags ? (
          <TagFilter />
        ) : (
          <p className="m-0 text-sm text-mauve-400">
            В этом разделе тегов нет.
          </p>
        )}
      </div>
      <Content {...props} />
    </>
  );
}

function SideGroup(props: { title: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={props.title}
      className="flex flex-col gap-0.5"
    >
      <p className="m-0 px-3 pb-1 text-xs font-semibold tracking-wide text-mauve-400 uppercase">
        {props.title}
      </p>
      {props.children}
    </div>
  );
}

function SideRow(props: {
  pressed: boolean;
  onClick(): void;
  label: string;
  icon?: ReactNode;
  count?: number;
  accent?: boolean;
  check?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className={cx(
        'flex h-10 flex-none items-center gap-3 rounded-lg px-3 text-left text-[15px] font-semibold text-mauve-300 hover:bg-mauve-900 active:scale-[0.98] motion-safe:transition-transform',
        props.accent
          ? 'aria-pressed:bg-accent/20 aria-pressed:text-accent'
          : 'aria-pressed:bg-mauve-800 aria-pressed:text-mauve-50',
      )}
    >
      {props.icon}
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
      {props.check && props.pressed ? (
        <Check aria-hidden="true" size={16} />
      ) : (
        props.count !== undefined && (
          <span className="text-sm text-mauve-400">{props.count}</span>
        )
      )}
    </button>
  );
}

/** 3. Computer: a sidebar with lists, type and tags. Phone: statuses in a bottom tab bar. */
export function SidebarLayout(props: Props) {
  const searching = props.q !== '';
  const { catalog } = useCatalog();
  const [view, setView] = useViewState();
  const counts = countByStatus(catalog.items, view.kd);
  const facets = tagFacets(catalog, view);
  const pickStatus = (st: Status) => {
    setView((v) => (v.st === st ? v : { ...v, st, tg: [] }));
    props.onQ('');
  };
  const toggleTag = (tag: string) =>
    setView((v) => ({
      ...v,
      tg: v.tg.includes(tag) ? v.tg.filter((t) => t !== tag) : [...v.tg, tag],
    }));

  return (
    <div className="mx-auto max-w-[1440px] lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r border-mauve-800 px-3 py-5 lg:flex">
        <div className="flex flex-col items-start gap-2 px-3">
          <Logo />
          <FakeBadge />
        </div>
        <SearchField {...props} />
        <SideGroup title="Списки">
          {STATUSES.map((s) => (
            <SideRow
              key={s.key}
              pressed={!searching && view.st === s.key}
              onClick={() => pickStatus(s.key)}
              icon={<StatusIcon status={s.key} color={s.color} size={18} />}
              label={s.name}
              count={counts[s.key]}
            />
          ))}
        </SideGroup>
        <SideGroup title="Тип">
          {KIND_FILTERS.map(([kd, name]) => (
            <SideRow
              key={kd}
              accent
              pressed={view.kd === kd}
              onClick={() => setView((v) => ({ ...v, kd }))}
              label={name}
            />
          ))}
        </SideGroup>
        {!searching && facets.length > 0 && (
          <SideGroup title="Теги">
            {facets.map((f) => (
              <SideRow
                key={f.tag}
                check
                pressed={f.selected}
                onClick={() => toggleTag(f.tag)}
                label={f.tag}
                count={f.count}
              />
            ))}
          </SideGroup>
        )}
        <div className="mt-auto flex items-center gap-2 pl-3">
          <SyncText className="flex-1" />
          <SettingsButton />
        </div>
      </aside>

      <div className="min-w-0">
        <header className={cx(HEADER, 'lg:hidden')}>
          <div className="px-4">
            <TopBar {...props} />
            <KindsAndTags searching={searching} />
          </div>
        </header>
        <main className="px-4 pt-4 pb-28 lg:px-8 lg:pt-7 lg:pb-20">
          <h2 className="m-0 mb-5 hidden font-display text-[26px] font-bold lg:block">
            {searching ? 'Поиск' : statusInfo(view.st).name}{' '}
            {!searching && (
              <span className="text-mauve-400">{counts[view.st]}</span>
            )}
          </h2>
          {props.q ? <SearchResults q={props.q} /> : <CatalogSection />}
        </main>
      </div>

      <nav
        aria-label="Статусы"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-mauve-800 bg-mauve-950/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {STATUSES.map((s) => {
          const on = !searching && view.st === s.key;
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              onClick={() => pickStatus(s.key)}
              className="flex h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-semibold text-mauve-400 aria-pressed:text-mauve-50"
            >
              <StatusIcon
                status={s.key}
                color={on ? s.color : undefined}
                size={22}
              />
              <span>
                {s.name} <span className="opacity-60">{counts[s.key]}</span>
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
