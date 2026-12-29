import { TitleLink } from '../../app/PageLinks';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { Button } from '../../shared/ui/Button';
import { buttonClass } from '../../shared/ui/buttonClass';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { FramePicture, FrameWords } from '../catalog/OnFrame';
import { useLater } from '../catalog/useLater';

/** На телефоне кнопки делят ряд поровну. */
const BUTTON = 'max-lg:flex-1 max-lg:px-3';

/**
 * «Напотом». Нажатая того же цвета, меняются слова и значок: синяя спорила бы с цветом
 * кадра (решение пользователя 28.12.2026). В другом списке — его имя, уже не кнопка.
 */
function Later({ card }: { card: Card }) {
  const { saved, toggle } = useLater(card);
  const { status } = card;
  if (status && status !== 'later') {
    return (
      <span
        className={cx(
          'inline-flex h-11 items-center justify-center gap-2 px-2 font-semibold text-mauve-50',
          BUTTON,
        )}
      >
        <StatusIcon status={status} size={18} solid />
        {statusInfo(status).name}
      </span>
    );
  }
  return (
    <Button
      variant="veil"
      aria-pressed={saved}
      onClick={() => void toggle()}
      className={cx('pointer-events-auto', BUTTON)}
    >
      <StatusIcon status="later" size={18} solid={saved} />
      {saved ? 'В «Напотом»' : 'Напотом'}
    </Button>
  );
}

/**
 * Лучшее из похожего баннером над списком, от фильтров не зависит. Вид — слайд карусели главной
 * с двумя кнопками (выбор пользователя 30.12.2026). Темнота своя (`lead-dark`, `lead-words` в
 * index.css): от полосы слайда во всю ширину белые кадры серели.
 */
export function SimilarLead(props: { card: Card; backdrop: string }) {
  const { card, backdrop } = props;
  const { item } = card;
  return (
    <section
      aria-label={item.title}
      className="lead group/frame relative mb-6 flex min-h-[340px] items-end overflow-hidden rounded-2xl bg-mauve-900 lg:mb-7 lg:min-h-[clamp(344px,26cqi,460px)]"
    >
      <FramePicture path={backdrop} first />
      <span className="lead-dark absolute -inset-px" />
      {/* Ссылка — весь баннер. Она лежит под содержимым, а не вокруг него: кнопку внутрь ссылки
          класть нельзя. Содержимое нажатия пропускает, кнопки ловят свои. */}
      <TitleLink
        title={item}
        item={item}
        twin
        className="lead-link absolute inset-0 rounded-2xl"
      >
        {null}
      </TitleLink>
      <div className="pointer-events-none relative flex w-full flex-col items-start gap-4 p-4 lg:gap-[22px] lg:p-8">
        <div className="lead-words relative isolate flex max-w-full origin-bottom-left flex-col gap-2.5 motion-safe:transition-[scale] lg:gap-3">
          <FrameWords card={card} badge="Советуем" heading>
            {card.years && <span className="flex-none">{card.years}</span>}
            <span className="truncate">{card.more}</span>
          </FrameWords>
        </div>
        {/* `relative` — поверх темноты за словами. */}
        <div className="relative flex w-full gap-2.5">
          <TitleLink
            title={item}
            item={item}
            className={buttonClass('light', cx('pointer-events-auto', BUTTON))}
          >
            Подробнее
          </TitleLink>
          <Later card={card} />
        </div>
      </div>
      <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-mauve-50/8 ring-inset" />
    </section>
  );
}
