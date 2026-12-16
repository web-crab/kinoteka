import { Settings } from 'lucide-react';
import { useCatalog, useServices } from '../../app/context';
import { Logo } from '../../app/Logo';
import { useSheetNav } from '../../app/nav';
import { KindTabs } from './KindTabs';
import { SearchBox } from './SearchBox';
import { StatusTabs } from './StatusTabs';
import { TagFilter } from './TagFilter';

export function Header(props: { q: string; onQ(q: string): void }) {
  const { backend } = useServices();
  const { sync } = useCatalog();
  const nav = useSheetNav();
  const searching = props.q !== '';
  return (
    <header className="sticky top-0 z-10 border-b border-indigo-900 bg-gray-950/92 backdrop-blur-md">
      <div className="mx-auto max-w-[1240px] px-4">
        <div className="flex items-center gap-3 pt-3">
          <Logo />
          {backend.mode === 'fake' && (
            <span className="rounded-full bg-pink-950 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-pink-400">
              Тестовые данные
            </span>
          )}
          <span className="ml-auto text-[13px] whitespace-nowrap text-violet-300">
            {sync}
          </span>
          <button
            type="button"
            aria-label="Настройки"
            className="grid size-11 flex-none place-items-center rounded-xl hover:bg-indigo-900 active:scale-[0.94] motion-safe:transition-transform"
            onClick={() => nav.open('/settings')}
          >
            <Settings aria-hidden="true" size={20} />
          </button>
        </div>
        <SearchBox q={props.q} onQ={props.onQ} />
        <StatusTabs searching={searching} onPick={() => props.onQ('')} />
        <KindTabs />
        {!searching && <TagFilter />}
      </div>
    </header>
  );
}
