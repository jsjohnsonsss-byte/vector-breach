/**
 * Компенсация задержки Bluetooth-наушников (0…250 мс). Значение
 * прибавляется к моменту планирования SFX, поэтому звук приходит
 * одновременно с картинкой.
 */
export class BtLatency {
  offsetSec = 0;

  setOffsetMs(ms: number): void {
    const clamped = ms < 0 ? 0 : ms > 250 ? 250 : ms;
    this.offsetSec = clamped / 1000;
  }
}
