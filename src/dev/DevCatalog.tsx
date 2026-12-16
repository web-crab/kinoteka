// TEMPORARY, dev server only: switches between header layout variants on the real catalog.
// Remove this folder and the DevCatalog lines in CatalogScreen once a layout is chosen.
import { useState, type ReactNode } from 'react';
import { FilterMenuLayout, SidebarLayout, TwoRowsLayout } from './layouts';

const KEY = 'kt-layout';
const LAYOUTS = [
  { id: 'now', name: 'Сейчас' },
  { id: 'rows', name: 'Две строки' },
  { id: 'menu', name: 'Фильтр в меню' },
  { id: 'side', name: 'Боковая панель' },
];

export default function DevCatalog(props: {
  q: string;
  onQ(q: string): void;
  current: ReactNode;
}) {
  const [layout, setLayout] = useState(
    () => localStorage.getItem(KEY) ?? 'now',
  );
  const pick = (id: string) => {
    localStorage.setItem(KEY, id);
    setLayout(id);
  };
  const name = LAYOUTS.find((l) => l.id === layout)?.name;

  return (
    <>
      {layout === 'rows' ? (
        <TwoRowsLayout q={props.q} onQ={props.onQ} />
      ) : layout === 'menu' ? (
        <FilterMenuLayout q={props.q} onQ={props.onQ} />
      ) : layout === 'side' ? (
        <SidebarLayout q={props.q} onQ={props.onQ} />
      ) : (
        props.current
      )}
      <div
        role="group"
        aria-label="Шапка (временно)"
        style={{
          position: 'fixed',
          right: 12,
          bottom: 'calc(76px + env(safe-area-inset-bottom))',
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: 5,
          borderRadius: 12,
          background: 'rgb(0 0 0 / 0.8)',
          border: '1px solid rgb(255 255 255 / 0.25)',
          color: '#fff',
          font: '600 12px/1 system-ui, sans-serif',
        }}
      >
        {LAYOUTS.map((l, i) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === layout}
            title={l.name}
            onClick={() => pick(l.id)}
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              font: 'inherit',
              background: l.id === layout ? '#fff' : 'transparent',
              color: l.id === layout ? '#000' : '#fff',
            }}
          >
            {i}
          </button>
        ))}
        <span style={{ padding: '0 6px', whiteSpace: 'nowrap', opacity: 0.85 }}>
          {name}
        </span>
      </div>
    </>
  );
}
