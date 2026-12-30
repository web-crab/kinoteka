import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';

/** Длиннее этого, в знаках, `brief` показывает начало: три строки компьютера — до 200 знаков. */
const LONG = 240;

/**
 * «О чём»: описание под шапкой. Нет его на русском — так и сказано: у редкого фильма нет и
 * остального, и пустая страница казалась бы недогруженной.
 */
export function About(props: {
  text: string;
  /** Описание этого сезона, а не всего сериала. */
  season?: number;
  /** Длинное — тремя строками и «Дальше»: сезоны под ним остаются на первом экране. */
  brief?: boolean;
}) {
  const { text, season } = props;
  const [open, setOpen] = useState(false);
  const long = props.brief && text.length > LONG;
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <section
      aria-label={season ? `О чём ${season} сезон` : 'О чём'}
      className="min-w-0 flex-1 @min-[1400px]:flex-initial"
    >
      <h2 className={HEAD}>
        О чём
        {season && <span className="text-mauve-400">{season} сезон</span>}
      </h2>
      <div className="w-[65ch] max-w-full text-base leading-relaxed @min-[1400px]:text-xl @min-[1400px]:leading-relaxed">
        <p
          className={cx('m-0 text-mauve-100', long && !open && 'line-clamp-3')}
        >
          {text || (
            <span className="text-mauve-400">Описания на русском нет</span>
          )}
        </p>
        {/* Во всю ширину текста, как в рецензиях: узкую пульт проскакивал бы. */}
        {long && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="-mx-2 flex h-11 w-[calc(100%+16px)] items-center gap-1.5 rounded-lg px-2 font-semibold text-mauve-300 hover:text-mauve-50"
          >
            {open ? 'Свернуть' : 'Дальше'}
            <Chevron size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
