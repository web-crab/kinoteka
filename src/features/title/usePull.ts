import { useEffect, useEffectEvent, useRef } from 'react';
import { EASE_OUT } from '../../shared/ui/plate';

/** Дальше этого отпущенный кадр закрывается, px; брошенный быстро — и раньше. */
const FAR = 110;
/** Быстрый бросок, px/мс. */
const FLING = 0.5;
const SETTLE = 200;

/**
 * Кадр тянут вниз пальцем: он идёт за ним, под ним проступает страница; отпустили далеко или
 * бросили — закрывается, иначе возвращается (выбор пользователя 30.12.2026 из макетов; мышь не
 * тянет — его же слова). Вбок листает сам браузер (`touch-action`): нам он отдаёт только ход
 * вниз, поэтому жесты не спорят. Приближенный щипком кадр двигает тоже он.
 *
 * `track` — кадры, `back` — чёрное под ними; всё с `data-fades` в том же слое гаснет.
 */
export function usePull(close: () => void) {
  const track = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const shut = useEffectEvent(close);
  useEffect(() => {
    const box = track.current;
    if (!box) return;
    let from: { x: number; y: number; id: number } | null = null;
    let last = { y: 0, t: 0 };
    let speed = 0;
    let pulled = 0;
    let going = false;
    let closing: ReturnType<typeof setTimeout> | undefined;
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : SETTLE;

    const show = (y: number, time = 0) => {
      const part = Math.min(y / (box.clientHeight * 0.6), 1);
      const set = (el: HTMLElement, opacity: number) => {
        el.style.transition = time
          ? `translate ${time}ms ${EASE_OUT}, scale ${time}ms ${EASE_OUT}, opacity ${time}ms ${EASE_OUT}`
          : 'none';
        el.style.opacity = String(opacity);
      };
      set(box, closing ? 0 : 1);
      box.style.translate = `0 ${y}px`;
      box.style.scale = String(1 - part * 0.2);
      if (back.current) set(back.current, 1 - part);
      for (const el of box
        .closest('dialog')
        ?.querySelectorAll<HTMLElement>('[data-fades]') ?? [])
        set(el, 1 - Math.min(y / 80, 1));
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isPrimary || closing || zoomed())
        return;
      from = { x: e.clientX, y: e.clientY, id: e.pointerId };
      last = { y: e.clientY, t: e.timeStamp };
      speed = 0;
    };
    const move = (e: PointerEvent) => {
      if (from?.id !== e.pointerId) return;
      if (!going) {
        const dx = Math.abs(e.clientX - from.x);
        const dy = e.clientY - from.y;
        if (Math.max(dx, Math.abs(dy)) < 8) return;
        if (dy < dx) {
          from = null;
          return;
        }
        going = true;
        // Палец прошёл 8 px, пока мы ждали: кадр начинает с места, а не прыгает.
        from.y = e.clientY;
        box.setPointerCapture(e.pointerId);
      }
      const dt = e.timeStamp - last.t;
      if (dt > 0) speed = (e.clientY - last.y) / dt;
      last = { y: e.clientY, t: e.timeStamp };
      pulled = Math.max(e.clientY - from.y, 0);
      show(pulled);
    };
    const up = (e: PointerEvent) => {
      if (from?.id !== e.pointerId) return;
      from = null;
      if (!going) return;
      going = false;
      // Остановился и отпустил — скорости уже нет.
      const flung = pulled > 24 && speed > FLING && e.timeStamp - last.t < 80;
      if (e.type === 'pointerup' && (pulled > FAR || flung)) {
        closing = setTimeout(() => shut(), ms);
        show(ms ? box.clientHeight * 0.6 : pulled, ms);
      } else show(0, ms);
    };

    const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
    const allow = () => {
      box.style.touchAction = zoomed() ? '' : 'pan-x pinch-zoom';
    };
    allow();
    const off = new AbortController();
    const { signal } = off;
    window.visualViewport?.addEventListener('resize', allow, { signal });
    box.addEventListener('pointerdown', down, { signal });
    box.addEventListener('pointermove', move, { signal });
    box.addEventListener('pointerup', up, { signal });
    box.addEventListener('pointercancel', up, { signal });
    return () => {
      off.abort();
      clearTimeout(closing);
    };
  }, []);
  return { track, back };
}
