import { Bookmark } from 'lucide-react';
import { useRef, useState } from 'react';
import { useServices } from '../../app/context';
import type { Card } from '../../shared/domain/card';
import {
  commitMessage,
  itemOf,
  removeItem,
  setStatus,
} from '../../shared/domain/catalog';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { useSavedKind } from '../../shared/title';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { RemoveQuestion } from './RemoveQuestion';

/** Тень того, что лежит на постере: плашек и уголка. */
export const ON_POSTER_SHADOW = 'shadow-[0_2px_8px_rgb(0_0_0/0.45)]';

/** Светлый, едва заметный край внутри тёмной плашки: так её видно на тёмном постере. */
export const ON_POSTER_EDGE = 'ring-1 ring-mauve-50/8 ring-inset';

/**
 * Квадрат в правом верхнем углу постера: левый нижний угол скруглён как у плашки, правый
 * верхний — как у постера (светлый край внутри идёт по его дуге). 34 px: значок стоит на
 * строке цифр оценки и так же далеко от угла.
 */
const CORNER = cx(
  'absolute top-0 right-0 grid size-[34px] place-items-center rounded-tr-xl rounded-bl-[11px]',
  ON_POSTER_SHADOW,
);

const LATER = statusInfo('later');

/**
 * Правый верхний угол постера карточки там, где список показывает списки. Записи нет в
 * каталоге — уголок предлагает «Напотом»: щелчок или касание сохраняет её, не открывая окна.
 * Запись в «Напотом» показывает его нажатым, второе нажатие её убирает; если на ней есть
 * теги, они пропали бы вместе с ней, поэтому сперва вопрос на постере (`RemoveQuestion`).
 * Другой список — только метка (нажатие открывает окно, как везде на постере). Не внутри
 * ссылки карточки: кнопка в ссылке для чтения с экрана не кнопка. Лежит над постером в
 * коробке его размера, которая поддаётся под нажатием вместе с ним.
 */
export function CardCorner(props: { card: Card }) {
  const services = useServices();
  const kindToSave = useSavedKind();
  // Нажат сразу, пока карточка топа спрашивает у TMDB тип; следующие нажатия ждут ответа.
  const [saving, setSaving] = useState(false);
  // Вопрос на постере и теги, о которых он; закрытый ещё сворачивается, null — его нет.
  const [question, setQuestion] = useState<{
    tags: readonly string[];
    open: boolean;
  } | null>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const cornerRef = useRef<HTMLButtonElement>(null);
  const { item, status } = props.card;
  if (status === undefined) return null;
  const saved = status === 'later' || saving;
  const closeQuestion = () => {
    setQuestion((q) => q && { ...q, open: false });
    // Фокус из вопроса — на уголок, иначе пульт начал бы с верха страницы. Ушедший в другое
    // место не трогаем.
    const active = document.activeElement;
    if (active === document.body || boxRef.current?.contains(active)) {
      cornerRef.current?.focus({ preventScroll: true });
    }
  };
  const remove = () => {
    if (question) closeQuestion();
    services.catalog.change(
      removeItem(item.id),
      commitMessage.remove(item.title),
    );
    services.notify(`«${item.title}» убрано из «${LATER.name}»`);
  };
  const toggle = async () => {
    if (saving) return;
    if (status === 'later') {
      // Теги знает каталог: у карточки из поиска или топа запись без них.
      const { tags } = itemOf(services.catalog.get().catalog, item.id) ?? {};
      if (tags?.length) setQuestion({ tags, open: true });
      else remove();
      return;
    }
    setSaving(true);
    const kind = await kindToSave(props.card);
    services.catalog.change(
      setStatus(item, LATER.key, kind, new Date().toISOString()),
      commitMessage.status(LATER.name, item.title),
    );
    services.notify(`«${item.title}» → ${LATER.name}`);
    setSaving(false);
  };
  return (
    <span
      ref={boxRef}
      className="pointer-events-none absolute inset-x-0 top-0 z-[1] aspect-[2/3] overflow-hidden rounded-xl transition-[scale] duration-200 ease-in-out group-active:scale-[0.99]"
    >
      {status === null || saved ? (
        <button
          ref={cornerRef}
          type="button"
          // Стрелки пульта и Tab его обходят: пространственная навигация браузера при любой
          // стрелке берёт сперва кнопку внутри карточки в фокусе, и каждая карточка стоила бы
          // двух нажатий. С пультом — списки в окне.
          tabIndex={-1}
          aria-pressed={saved}
          aria-label={`${LATER.name}: ${item.title}`}
          title={saved ? `Убрать из «${LATER.name}»` : `В «${LATER.name}»`}
          onClick={toggle}
          className={cx(
            CORNER,
            'pointer-events-auto origin-top-right outline-none focus-visible:ring-[2.5px] focus-visible:ring-accent focus-visible:ring-inset motion-safe:transition-transform active:scale-95',
            saved
              ? 'text-mauve-950'
              : cx('bg-mauve-950/85 text-mauve-50', ON_POSTER_EDGE),
            // Под вопросом не просвечивает; фокус вернуть на него можно.
            question?.open && 'opacity-0',
          )}
          style={saved ? { background: LATER.color } : undefined}
        >
          {saved ? (
            <StatusIcon status="later" size={18} solid />
          ) : (
            <Bookmark
              aria-hidden="true"
              size={18}
              strokeWidth={2.2}
              className="flex-none"
            />
          )}
        </button>
      ) : (
        // Для чтения с экрана список называет ссылка карточки.
        <span
          aria-hidden="true"
          className={cx(CORNER, 'text-mauve-950')}
          style={{ background: statusInfo(status).color }}
        >
          <StatusIcon status={status} size={18} solid />
        </span>
      )}
      {question && (
        <RemoveQuestion
          title={item.title}
          tags={question.tags}
          open={question.open}
          onRemove={remove}
          onKeep={closeQuestion}
          onFolded={() => setQuestion(null)}
        />
      )}
    </span>
  );
}
