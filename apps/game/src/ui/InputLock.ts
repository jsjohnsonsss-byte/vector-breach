/**
 * Защита от сквозного касания. Блокировка стоит на уровне окна в фазе
 * перехвата, поэтому срабатывает раньше любой кнопки на любом экране —
 * независимо от того, слушает она pointerdown или click.
 */
let lockedUntil = 0;
let installed = false;

export function lockInput(ms: number): void {
  const until = performance.now() + Math.max(0, ms);
  if (until > lockedUntil) lockedUntil = until;
}

export function inputLocked(): boolean {
  return performance.now() < lockedUntil;
}

/**
 * Гасит касания на элементе и ставит общую блокировку. Визуально экран
 * остаётся на месте, меняется только приём событий.
 */
export function guardElement(el: HTMLElement, ms = 400): void {
  lockInput(ms);

  const prev = el.style.pointerEvents;
  el.style.pointerEvents = 'none';

  window.setTimeout(() => {
    el.style.pointerEvents = prev === '' ? 'auto' : prev;
  }, ms);
}

const HANDLED = ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend'] as const;

/**
 * Глобальный перехватчик. Ставится один раз при загрузке. Пока идёт
 * блокировка, события не доходят ни до одного обработчика.
 */
export function installGlobalGuard(): void {
  if (installed) return;
  installed = true;

  const swallow = (event: Event): void => {
    if (!inputLocked()) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
    event.preventDefault();
  };

  for (const type of HANDLED) {
    window.addEventListener(type, swallow, { capture: true, passive: false });
  }
}
