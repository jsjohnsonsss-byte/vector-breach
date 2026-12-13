import { getNoiseBuffer } from './dsp/Noise';
import { pluck } from './dsp/Envelope';
import { comboFreq } from './dsp/Pentatonic';

/**
 * Набор SFX, синтезируемых на лету. Каждый метод создаёт короткоживущие
 * узлы и планирует их остановку — память не накапливается.
 */
export class Synth {
  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
  ) {}

  private voice(
    type: OscillatorType,
    freq: number,
    time: number,
    dur: number,
    peak: number,
    sweepTo?: number,
  ): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (sweepTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), time + dur);
    }

    pluck(g.gain, time, peak, 0.006, dur);
    osc.connect(g);
    g.connect(this.out);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private noise(
    time: number,
    dur: number,
    peak: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
  ): void {
    const src = this.ctx.createBufferSource();
    src.buffer = getNoiseBuffer(this.ctx);

    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, time);
    f.Q.setValueAtTime(q, time);

    const g = this.ctx.createGain();
    pluck(g.gain, time, peak, 0.003, dur);

    src.connect(f);
    f.connect(g);
    g.connect(this.out);
    src.start(time);
    src.stop(time + dur + 0.05);
  }

  /** Убийство: нота пентатоники по номеру комбо. */
  kill(comboIndex: number, time: number): void {
    this.voice('triangle', comboFreq(comboIndex), time, 0.16, 0.22);
    if (comboIndex >= 9) {
      this.voice('sine', comboFreq(comboIndex) / 2, time, 0.3, 0.16);
    }
  }

  /** Парирование: короткий восходящий свип и металлический призвук. */
  parry(time: number): void {
    this.voice('square', 520, time, 0.13, 0.2, 1180);
    this.noise(time, 0.09, 0.18, 'bandpass', 2400, 6);
  }

  /** Рывок: низкий свист с падением. */
  dash(time: number): void {
    this.noise(time, 0.12, 0.14, 'highpass', 1400, 2);
    this.voice('sawtooth', 300, time, 0.1, 0.09, 90);
  }

  /** Тап-импульс: короткий щелчок синтезатора. */
  pulse(time: number): void {
    this.voice('sine', 880, time, 0.07, 0.14, 440);
    this.noise(time, 0.05, 0.1, 'highpass', 3200, 3);
  }

  /** Недоступный импульс: глухой щелчок (Глава 2.5). */
  cooldownClick(time: number): void {
    this.voice('sine', 180, time, 0.05, 0.1, 120);
  }

  /** Получение урона: тяжёлый низкий удар. */
  hurt(time: number): void {
    this.voice('sawtooth', 150, time, 0.26, 0.26, 55);
    this.noise(time, 0.14, 0.16, 'lowpass', 700, 1);
  }

  /** Смерть: нисходящий тон с долгим хвостом. */
  death(time: number): void {
    this.voice('triangle', 320, time, 0.7, 0.22, 60);
    this.voice('sine', 160, time + 0.05, 0.9, 0.16, 40);
  }

  /** Появление карты: короткий мажорный аккорд-арпеджио. */
  card(time: number): void {
    this.voice('triangle', 440, time, 0.12, 0.14);
    this.voice('triangle', 660, time + 0.06, 0.12, 0.12);
    this.voice('triangle', 880, time + 0.12, 0.16, 0.12);
  }

  /** Интерфейсный тик. */
  ui(time: number): void {
    this.voice('square', 760, time, 0.045, 0.07);
  }

  /** Новый сектор: восходящая кварта. */
  sector(time: number): void {
    this.voice('sawtooth', 220, time, 0.18, 0.12);
    this.voice('sawtooth', 293, time + 0.1, 0.26, 0.12);
  }
}
