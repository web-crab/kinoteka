import { TitleLink } from '../../app/PageLinks';
import type { Card } from '../../shared/domain/card';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { Button } from '../../shared/ui/Button';
import { ACTION, buttonClass } from '../../shared/ui/buttonClass';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { OnFrame } from '../catalog/OnFrame';
import { useLater } from '../catalog/useLater';

/** На телефоне кнопки делят ряд поровну. */
const BUTTON = 'max-lg:flex-1 max-lg:px-3';

/**
 * «Напотом». Нажатая того же цвета, меняются слова и значок: синяя спорила бы с цветом
 * кадра (решение пользователя 28.12.2026). В другом списке — его имя, уже не кнопка.
 */
function Later({ card }: { card: Card }) {
  const { saved, toggle } = useLater(card, true);
  const { status } = card;
  if (status && status !== 'later') {
    return (
      <span
        className={cx(
          ACTION,
          'inline-flex h-11 items-center justify-center gap-2 px-2 text-mauve-50 tv:h-14',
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
      onClick={toggle}
      className={cx('pointer-events-auto', BUTTON)}
    >
      <StatusIcon status="later" size={18} solid={saved} />
      {saved ? 'В «Напотом»' : 'Напотом'}
    </Button>
  );
}

/**
 * Лучшее из похожего баннером над списком, от фильтров не зависит: слайд карусели главной с
 * двумя кнопками (выбор пользователя 30.12.2026).
 */
export function SimilarLead(props: { card: Card; backdrop: string }) {
  const { card, backdrop } = props;
  const { item } = card;
  return (
    <section
      aria-label={item.title}
      className="group/frame relative mb-6 h-80 tv:h-[clamp(344px,26cqi,460px)] overflow-hidden rounded-2xl bg-mauve-900"
    >
      <OnFrame
        card={card}
        path={backdrop}
        first
        badge="Советуем"
        actions={
          <>
            <TitleLink
              title={item}
              item={item}
              className={buttonClass(
                'light',
                cx('pointer-events-auto', BUTTON),
              )}
            >
              Подробнее
            </TitleLink>
            <Later card={card} />
          </>
        }
      >
        {card.years && <span className="flex-none">{card.years}</span>}
        <span className="truncate">{card.more}</span>
      </OnFrame>
      <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-mauve-50/8 ring-inset" />
    </section>
  );
}
