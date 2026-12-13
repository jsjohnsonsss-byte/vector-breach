import { getNoiseBuffer } from './dsp/Noise';
import { pluck } from './dsp/Envelope';
import { semitoneFreq } from './dsp/Pentatonic';

const BPM = 90;
const STEPS_PER_BAR = 16;
const LOOP_STEPS = STEPS_PER_BAR * 8;
const STEP_SEC = 60 / BPM / 4;
const LOOKAHEAD = 0.22;
const BASS_BASE = 55;

/**
 * Тональность сектора: четыре прогрессии. Смена сектора меняет краску,
 * а не громкость — усиление идёт отдельными слоями ниже.
 */
const PROGRESSIONS: number[][] = [
  [0, 0, 5, 3],
  [-2, -2, 3, 1],
  [3, 3, 8, 6],
  [-4, -4, 1, -1],
];

const ARP: number[] = [0, 3, 7, 10, 12, 10, 7, 3];

/**
 * Пошаговый секвенсор Dark Synthwave. Планирует ноты с опережением,
 * поэтому ритм не зависит от плавности кадров. Слои подключаются
 * плавно: бас и ударные всегда, дальше по уровню плотности.
 */
export class Sequencer {
  private nextTime = 0;
  private step = 0;
  private running = false;
  private progression = PROGRESSIONS[0];

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
  ) {}

  /** Тональность текущего сектора. */
  setSector(sector: number): void {
    const idx = Math.abs(sector - 1) % PROGRESSIONS.length;
    this.progression = PROGRESSIONS[idx];
  }

  start(): void {
    this.nextTime = this.ctx.currentTime + 0.08;
    this.step = 0;
    this.running = true;
  }

  stop(): void {
    this.running = false;
    this.nextTime = 0;
  }

  tick(intensity: number): void {
    if (!this.running) return;
    const horizon = this.ctx.currentTime + LOOKAHEAD;

    while (this.nextTime < horizon) {
      this.schedule(this.step, this.nextTime, intensity);
      this.nextTime += STEP_SEC;
      this.step = (this.step + 1) % LOOP_STEPS;
    }
  }

  private schedule(step: number, time: number, intensity: number): void {
    const bar = Math.floor(step / STEPS_PER_BAR) % 8;
    const root = this.progression[bar % 4];
    const inBar = step % STEPS_PER_BAR;

    // Вторая половина петли играет арпеджио октавой выше: мягкий подъём.
    const lift = bar >= 4 ? 12 : 0;

    // Бас — всегда.
    if (inBar === 0 || inBar === 3 || inBar === 6 || inBar === 8 || inBar === 11 || inBar === 14) {
      const accent = inBar === 0 ? 0.17 : 0.11;
      this.tone('sawtooth', semitoneFreq(BASS_BASE, root), time, 0.26, accent, 220);
    }

    // Ударные — всегда.
    if (inBar === 0 || inBar === 6 || inBar === 8) this.kick(time);
    if (intensity >= 2 && inBar === 14) this.kick(time);
    if (inBar === 2 || inBar === 10 || inBar === 14) this.hat(time, 0.05);
    if (intensity >= 1 && (inBar === 4 || inBar === 12)) this.hat(time, 0.035);

    // Арпеджио — с уровня 1.
    if (intensity >= 1 && inBar % 2 === 0) {
      const note = ARP[(step >> 1) % ARP.length] + lift;
      this.tone('square', semitoneFreq(BASS_BASE * 4, root + note), time, 0.1, 0.05, 1400);
    }

    // Подложка — с уровня 2: длинная терция, смягчает звук.
    if (intensity >= 2 && inBar === 0) {
      this.tone('triangle', semitoneFreq(BASS_BASE * 2, root + 3), time, 0.85, 0.055, 700);
      this.tone('triangle', semitoneFreq(BASS_BASE * 2, root + 7), time, 0.85, 0.045, 700);
    }

    // Искры — с уровня 3.
    if (intensity >= 3 && (inBar === 5 || inBar === 13)) {
      const note = ARP[(step >> 1) % ARP.length] + lift + 12;
      this.tone('sine', semitoneFreq(BASS_BASE * 4, root + note), time, 0.07, 0.032, 4000);
    }

    // Ведомая тема — с уровня 4.
    if (intensity >= 4 && inBar === 0) {
      this.tone('sawtooth', semitoneFreq(BASS_BASE * 4, root + 12), time, 0.7, 0.055, 900, 320);
    }
  }

  private tone(
    type: OscillatorType,
    freq: number,
    time: number,
    dur: number,
    peak: number,
    attackMs: number,
    cutoff?: number,
  ): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    let tail: AudioNode = osc;

    if (cutoff !== undefined) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(cutoff, time);
      f.Q.setValueAtTime(5, time);
      osc.connect(f);
      tail = f;
    }

    pluck(g.gain, time, peak, attackMs / 1000, dur);
    tail.connect(g);
    g.connect(this.out);
    osc.start(time);
    osc.stop(time + dur + 0.06);
  }

  private kick(time: number): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);

    pluck(g.gain, time, 0.32, 0.004, 0.16);
    osc.connect(g);
    g.connect(this.out);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private hat(time: number, peak: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = getNoiseBuffer(this.ctx);

    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(7000, time);

    const g = this.ctx.createGain();
    pluck(g.gain, time, peak, 0.002, 0.045);

    src.connect(f);
    f.connect(g);
    g.connect(this.out);
    src.start(time);
    src.stop(time + 0.09);
  }
}
