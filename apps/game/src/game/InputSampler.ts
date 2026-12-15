export type SamplerKind = 'down' | 'move' | 'up' | 'cancel' | 'tap';
export type SamplerHandler = (kind: SamplerKind, screenX: number, screenY: number) => void;

/** Если down потерялся, но пришёл move — считаем это началом касания. */
const RECOVER_RADIUS_PX = 26;

/**
 * Сырые касания. На слабых сенсорах pointerdown иногда теряется, а
 * pointermove приходит — поэтому жест восстанавливается. Дополнительно
 * слушаем pointerrawupdate, если браузер его поддерживает: это даёт
 * больше точек на медленных устройствах.
 */
export class InputSampler {
  private activeId: number | null = null;
  private downX = 0;
  private downY = 0;
  private readonly el: HTMLElement;
  private readonly handler: SamplerHandler;

  constructor(el: HTMLElement, handler: SamplerHandler) {
    this.el = el;
    this.handler = handler;

    el.addEventListener('pointerdown', this.onDown, { passive: true });
    el.addEventListener('pointermove', this.onMove, { passive: true });
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onCancel);
    el.addEventListener('lostpointercapture', this.onCancel);

    const supportsRaw = 'onpointerrawupdate' in window;
    if (supportsRaw) {
      el.addEventListener('pointerrawupdate', this.onMove as EventListener, { passive: true });
    }

    window.addEventListener('touchcancel', this.onWindowCancel, { passive: true });
    window.addEventListener('blur', this.onWindowCancel);
  }

  private readonly onDown = (e: PointerEvent): void => {
    if (this.activeId !== null) return;

    this.activeId = e.pointerId;
    this.downX = e.clientX;
    this.downY = e.clientY;

    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      // устройство не поддерживает захват — не критично
    }

    this.handler('down', e.clientX, e.clientY);
  };

  private readonly onMove = (e: PointerEvent): void => {
    if (this.activeId === null) {
      // Восстановление потерянного down по первому же движению рядом.
      const dx = e.clientX - this.downX;
      const dy = e.clientY - this.downY;
      if (dx * dx + dy * dy > RECOVER_RADIUS_PX * RECOVER_RADIUS_PX * 100) {
        this.activeId = e.pointerId;
        this.downX = e.clientX;
        this.downY = e.clientY;
        this.handler('down', e.clientX, e.clientY);
        return;
      }
      return;
    }

    if (this.activeId !== e.pointerId) return;
    this.handler('move', e.clientX, e.clientY);
  };

  private readonly onUp = (e: PointerEvent): void => {
    if (this.activeId !== e.pointerId) return;
    this.activeId = null;
    this.handler('up', e.clientX, e.clientY);
  };

  private readonly onCancel = (e: PointerEvent): void => {
    if (this.activeId !== e.pointerId) return;
    this.activeId = null;
    this.handler('cancel', e.clientX, e.clientY);
  };

  private readonly onWindowCancel = (): void => {
    if (this.activeId === null) return;
    this.activeId = null;
    this.handler('cancel', this.downX, this.downY);
  };
}
