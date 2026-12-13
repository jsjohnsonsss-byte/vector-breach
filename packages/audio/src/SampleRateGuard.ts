/**
 * Защита от треска при просадке производительности.
 *
 * Частоту дискретизации AudioContext на ходу изменить нельзя — она
 * задаётся при создании. Поэтому регулятор снижает не герцы, а число
 * одновременно звучащих голосов: отключает верхние слои музыки и
 * укорачивает хвосты. Слышимая разница та же, стоимость кадра — ниже.
 */
export class SampleRateGuard {
  quality = 1;

  private acc = 0;
  private frames = 0;
  private cooldown = 0;

  push(dtMs: number): number {
    this.acc += dtMs;
    this.frames++;

    if (this.acc < 700) return this.quality;

    const avg = this.acc / this.frames;
    this.acc = 0;
    this.frames = 0;

    if (this.cooldown > 0) {
      this.cooldown--;
      return this.quality;
    }

    if (avg > 17) {
      this.quality = 0.3;
      this.cooldown = 4;
    } else if (avg > 11) {
      this.quality = 0.6;
      this.cooldown = 3;
    } else if (avg < 8) {
      this.quality = Math.min(1, this.quality + 0.2);
    }

    return this.quality;
  }
}
