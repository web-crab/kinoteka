// TEMPORARY, dev server only: a switcher between palette variants, so they can be compared
// on the real screens. Utilities compile to var(--color-…), so each variant overrides the
// variables the components use: mauve-* (neutrals), pink-* (accent) and, for the original
// palette, the status colors. Remove this folder and its line in main.tsx once a palette is chosen.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import colors from 'tailwindcss/colors';

const KEY = 'kt-palette';
const NEUTRAL = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const ACCENT = ['300', '400', '500', '600', '700'];
const stock = colors as unknown as Record<string, Record<string, string>>;

/** Stock Tailwind families in place of mauve (neutrals) and pink (accent). */
function remap(neutral: string, accent: string): Record<string, string> {
  return Object.fromEntries([
    ...NEUTRAL.map((step) => [`mauve-${step}`, stock[neutral]?.[step] ?? '']),
    ...ACCENT.map((step) => [`pink-${step}`, stock[accent]?.[step] ?? '']),
  ]);
}

const CORAL = '#ff5a4e';

/** The old site's own colors (bg, card, line, mute, ink, accent, statuses). */
const ORIGINAL: Record<string, string> = {
  'mauve-950': '#16121c',
  'mauve-900': '#211b29',
  'mauve-800': '#342b3e',
  'mauve-400': '#a59cb0',
  'mauve-300': '#cbc4d2',
  'mauve-100': '#f1ecf5',
  'mauve-50': '#f1ecf5',
  'pink-400': CORAL,
  'pink-500': CORAL,
  'pink-600': CORAL,
  'indigo-400': '#5b8cff',
  'emerald-500': '#2fbf71',
  'amber-500': '#e0a526',
  'red-400': CORAL,
  'slate-400': '#9a8fa8',
};

const CURRENT = { id: 'a', name: 'mauve + розовый', vars: {} };
const PALETTES = [
  CURRENT,
  { id: 'b', name: 'slate + фиолетовый', vars: remap('slate', 'violet') },
  { id: 'c', name: 'zinc + фуксия', vars: remap('zinc', 'fuchsia') },
  { id: 'd', name: 'neutral + розовый', vars: remap('neutral', 'pink') },
  { id: 'e', name: 'исходная, со старого сайта', vars: ORIGINAL },
];

const style = document.createElement('style');

function apply(id: string) {
  const palette = PALETTES.find((p) => p.id === id) ?? CURRENT;
  const vars = Object.entries(palette.vars).map(([name, value]) => `--color-${name}:${value};`);
  style.textContent = `:root{${vars.join('')}}`;
  localStorage.setItem(KEY, palette.id);
}

// Mounted once from main.tsx: fast refresh of this file is not needed.
// eslint-disable-next-line react-refresh/only-export-components
function Switcher() {
  const [current, setCurrent] = useState(() => localStorage.getItem(KEY) ?? 'a');

  useEffect(() => apply(current), [current]);

  // Keys 1–5 switch too, outside text fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
      const palette = PALETTES[Number(e.key) - 1];
      if (palette) setCurrent(palette.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const name = PALETTES.find((p) => p.id === current)?.name;
  return (
    <div
      role="group"
      aria-label="Палитра (временно)"
      style={{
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
      {PALETTES.map((p, i) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.id === current}
          title={`${p.id.toUpperCase()}: ${p.name} (клавиша ${i + 1})`}
          onClick={() => setCurrent(p.id)}
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            font: 'inherit',
            background: p.id === current ? '#fff' : 'transparent',
            color: p.id === current ? '#000' : '#fff',
          }}
        >
          {p.id.toUpperCase()}
        </button>
      ))}
      <span style={{ padding: '0 6px', whiteSpace: 'nowrap', opacity: 0.85 }}>{name}</span>
    </div>
  );
}

export function mountPaletteSwitcher() {
  document.head.append(style);
  apply(localStorage.getItem(KEY) ?? 'a');

  const host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: '12px', bottom: '12px', zIndex: '50' });
  document.body.append(host);
  // An open sheet is a modal <dialog>: everything outside it is inert. Ride inside the topmost one.
  const follow = () => {
    const open = document.querySelectorAll('dialog[open]');
    const parent = open[open.length - 1] ?? document.body;
    if (host.parentElement !== parent) parent.append(host);
  };
  new MutationObserver(follow).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open'],
  });
  createRoot(host).render(<Switcher />);
}
