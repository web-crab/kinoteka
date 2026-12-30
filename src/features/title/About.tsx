import { useState } from 'react';
import { cx } from '../../shared/lib/cx';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { FoldRow } from '../../shared/ui/FoldButton';

/** Длиннее этого, в знаках, `brief` показывает начало: три строки компьютера — до 200 знаков. */
const LONG = 240;

/**
 * «О чём»: описание под шапкой. Нет никакого, ни русского, ни английского, — так и сказано: у
 * редкого фильма нет и остального, и пустая страница казалась бы недогруженной.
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
  return (
    <section
      aria-label={season ? `О чём ${season} сезон` : 'О чём'}
      className="min-w-0 flex-1 @min-[1400px]:flex-initial"
    >
      <h2 className={HEAD}>
        О чём
        {season && <span className="text-mauve-400">{season} сезон</span>}
      </h2>
      <div className="w-[65ch] max-w-full text-base leading-relaxed @min-[1400px]:text-xl">
        <p
          className={cx('m-0 text-mauve-100', long && !open && 'line-clamp-3')}
        >
          {text || <span className="text-mauve-400">Описания нет</span>}
        </p>
        {long && <FoldRow open={open} onClick={() => setOpen(!open)} />}
      </div>
    </section>
  );
}
