import { getNoiseBuffer } from './dsp/Noise';
import { pluck } from './dsp/Envelope';
import { semitoneFreq } from './dsp/Pentatonic';

const BPM = 92;
const STEP_SEC = 60 / BPM / 4;
const LOOP_STEPS = 64;
const LOOKAHEAD = 0.2;
const BASS_BASE = 55;

/** Корень каждого такта: ля, ля, ре, до — простая тёмная прогрессия. */
const ROOTS = [0, 0, 5, 3];
const ARP = [0, 3, 7, 10];

/**
 * Пошаговый секвенсор. Планирует ноты с опережением, поэтому ритм не
 * зависит от плавности requestAnimationFrame.
 */
export class Sequencer {
  private nextTime = 0;
  private step = 0;
  private running = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
  ) {}

  start(): void {
    this.nextTime = this.ctx.currentTime + 0.08;
    this.step = 0;
    this.running = true;
  }

  stop(): void {
    this.running = false;
    this.nextTime = 0;
  }

  tick(layers: boolean[]): void {
    if (!this.running) return;
    const horizon = this.ctx.currentTime + LOOKAHEAD;

    while (this.nextTime < horizon) {
      this.schedule(this.step, this.nextTime, layers);
      this.nextTime += STEP_SEC;
      this.step = (this.step + 1) % LOOP_STEPS;
    }
  }

  private schedule(step: number, time: number, layers: boolean[]): void {
    const bar = Math.floor(step / 16) % 4;
    const root = ROOTS[bar];
    const inBar = step % 16;

    if (layers[0] && inBar % 4 === 0) {
      this.tone('sawtooth', semitoneFreq(BASS_BASE, root), time, 0.3, 0.16, 220);
    }

    if (layers[1]) {
      if (inBar === 0 || inBar === 6 || inBar === 8) this.kick(time);
      if (inBar === 2 || inBar === 10 || inBar === 14) this.hat(time);
    }

    if (layers[2] && inBar % 2 === 0) {
      const note = ARP[(step >> 1) % ARP.length];
      this.tone('square', semitoneFreq(BASS_BASE * 4, root + note), time, 0.11, 0.055, 1200);
    }

    if (layers[3] && inBar === 0) {
      this.tone('triangle', semitoneFreq(BASS_BASE * 4, root + 12), time, 0.7, 0.07, 900, 300);
    }
  }

  private tone(
    type: OscillatorType,
    freq: number,
    time: number,
    dur: number,
    peak: number,
    attack: number,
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
      f.Q.setValueAtTime(6, time);
      osc.connect(f);
      tail = f;
    }

    pluck(g.gain, time, peak, attack / 1000, dur);
    tail.connect(g);
    g.connect(this.out);
    osc.start(time);
    osc.stop(time + dur + 0.06);
  }

  private kick(time: number): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);

    pluck(g.gain, time, 0.34, 0.004, 0.16);
    osc.connect(g);
    g.connect(this.out);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private hat(time: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = getNoiseBuffer(this.ctx);

    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(7000, time);

    const g = this.ctx.createGain();
    pluck(g.gain, time, 0.06, 0.002, 0.045);

    src.connect(f);
    f.connect(g);
    g.connect(this.out);
    src.start(time);
    src.stop(time + 0.09);
  }
}
