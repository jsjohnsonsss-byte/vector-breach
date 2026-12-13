export type SamplerKind = 'down' | 'move' | 'up' | 'cancel';
export type SamplerHandler = (kind: SamplerKind, screenX: number, screenY: number) => void;

/**
 * Сырые касания с экрана. Никакой логики: только события и координаты
 * в CSS-пикселях. Всё остальное — забота InputQuantizer и симуляции.
 */
export class InputSampler {
  private activeId: number | null = null;

  constructor(el: HTMLElement, handler: SamplerHandler) {
    el.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        if (this.activeId !== null) return;
        this.activeId = e.pointerId;
        if (el.setPointerCapture) {
          try {
            el.setPointerCapture(e.pointerId);
          } catch {
            /* устройство не поддерживает захват — не критично */
          }
        }
        handler('down', e.clientX, e.clientY);
      },
      { passive: true },
    );

    el.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        if (this.activeId !== e.pointerId) return;
        handler('move', e.clientX, e.clientY);
      },
      { passive: true },
    );

    const finish = (kind: SamplerKind) => (e: PointerEvent) => {
      if (this.activeId !== e.pointerId) return;
      this.activeId = null;
      handler(kind, e.clientX, e.clientY);
    };

    el.addEventListener('pointerup', finish('up'));
    el.addEventListener('pointercancel', finish('cancel'));
    el.addEventListener('lostpointercapture', finish('cancel'));
  }
}
