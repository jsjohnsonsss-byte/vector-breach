/**
 * Фоновый гул для паузы и Фото-режима: два расстроенных генератора
 * через низкий фильтр, громкость 20% от музыкальной шины.
 */
export class AmbientDrone {
  private a: OscillatorNode | null = null;
  private b: OscillatorNode | null = null;
  private g: GainNode | null = null;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
  ) {}

  start(): void {
    if (this.a !== null) return;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.2, this.ctx.currentTime + 0.6);

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(320, this.ctx.currentTime);

    const a = this.ctx.createOscillator();
    a.type = 'sine';
    a.frequency.setValueAtTime(48, this.ctx.currentTime);

    const b = this.ctx.createOscillator();
    b.type = 'triangle';
    b.frequency.setValueAtTime(72.4, this.ctx.currentTime);

    a.connect(f);
    b.connect(f);
    f.connect(g);
    g.connect(this.out);

    a.start();
    b.start();

    this.a = a;
    this.b = b;
    this.g = g;
  }

  stop(): void {
    const { a, b, g } = this;
    if (a === null || b === null || g === null) return;

    const now = this.ctx.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.linearRampToValueAtTime(0.0001, now + 0.35);

    a.stop(now + 0.4);
    b.stop(now + 0.4);

    this.a = null;
    this.b = null;
    this.g = null;
  }
}
