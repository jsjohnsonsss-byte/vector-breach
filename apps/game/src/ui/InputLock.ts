/**
 * Глобальная защита от «проскока» касания: тап, которым игрок закрыл
 * один экран, не должен попадать в кнопку на следующем.
 */
let lockedUntil = 0;

export function lockInput(ms: number): void {
  lockedUntil = performance.now() + Math.max(0, ms);
}

export function inputLocked(): boolean {
  return performance.now() < lockedUntil;
}

/** Ставит блокировку на элемент и снимает pointer-events на время. */
export function guardElement(el: HTMLElement, ms = 350): void {
  lockInput(ms);

  const prev = el.style.pointerEvents;
  el.style.pointerEvents = 'none';
  el.style.opacity = '0.985';

  window.setTimeout(() => {
    el.style.pointerEvents = prev === '' ? 'auto' : prev;
    el.style.opacity = '1';
  }, ms);
}
