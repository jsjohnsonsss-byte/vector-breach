import { getNoiseBuffer } from './dsp/Noise';
import { pluck } from './dsp/Envelope';
import { semitoneFreq } from './dsp/Pentatonic';
import { stepOn, type TrackDef } from './Track';
import { DEFAULT_TRACK } from './Presets';

const STEPS_PER_BAR = 16;
const LOOP_STEPS = STEPS_PER_BAR * 8;
const LOOKAHEAD = 0.22;
const BASS_BASE = 55;
const STALE_LIMIT = 0.5;

const PROGRESSIONS: number[][] = [
  [0, 0, 5, 3],
  [-2, -2, 3, 1],
  [3, 3, 8, 6],
  [-4, -4, 1, -1],
];

const SCALES: number[][] = [
  [0, 3, 5, 7, 10],
  [0, 1, 3, 5, 7, 8, 10],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 2, 3, 5, 7, 8, 11],
];

const PATTERNS: number[][] = [
  [0, 2, 4, 2],
  [4, 2, 0, 2],
  [0, 2, 4, 2, 4, 2, 0, 2],
  [0, 3, 1, 4, 2, 4, 1, 3],
];

function degreeToSemis(scaleIdx: number, degree: number): number {
  const scale = SCALES[scaleIdx] ?? SCALES[0];
  const oct = Math.floor(degree / scale.length);
  const idx = ((degree % scale.length) + scale.length) % scale.length;
  return scale[idx] + oct * 12;
}

/** Секвенсор, полностью управляемый описанием трека. */
export class Sequencer {
  private nextTime = 0;
  private step = 0;
  private running = false;
  private progression = PROGRESSIONS[0];
  private track: TrackDef = DEFAULT_TRACK;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
  ) {}

  setTrack(track: TrackDef): void {
    this.track = track;
  }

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

    const now = this.ctx.currentTime;

    if (this.nextTime < now - STALE_LIMIT) {
      this.nextTime = now + 0.05;
      this.step = 0;
    }

    const stepSec = 60 / Math.max(30, this.track.bpm) / 4;
    const horizon = now + LOOKAHEAD;
    let guard = 0;

    while (this.nextTime < horizon && guard < 32) {
      guard++;
      const isOff = this.step % 2 === 1;
      const swing = isOff ? stepSec * (this.track.swing / 100) * 0.5 : 0;
      this.schedule(this.step, this.nextTime + swing, intensity, stepSec);
      this.nextTime += stepSec;
      this.step = (this.step + 1) % LOOP_STEPS;
    }

    if (this.nextTime < now - STALE_LIMIT) this.nextTime = now + 0.05;
  }

  private schedule(step: number, time: number, intensity: number, stepSec: number): void {
    const tr = this.track;
    const bar = Math.floor(step / STEPS_PER_BAR) % 8;
    const root = this.progression[bar % 4] + tr.root;
    const inBar = step % STEPS_PER_BAR;
    const lift = bar >= 4 ? 12 : 0;
    const dur = stepSec * 3 * Math.max(0.3, tr.decay);

    if (inBar % 4 === 0) {
      this.tone(
        tr.bassWave,
        semitoneFreq(BASS_BASE, root),
        time,
        dur,
        tr.bassGain,
        220,
        tr.bassCutoff,
        tr.detune * 0.25,
      );
    }

    if (stepOn(tr.kickMask, inBar)) this.kick(time, tr.drumsGain);
    if (stepOn(tr.hatMask, inBar)) this.hat(time, tr.drumsGain * 0.16 * tr.hatDrive, 7000);
    if (stepOn(tr.openHatMask, inBar)) this.hat(time, tr.drumsGain * 0.12 * tr.hatDrive, 5200);
    if (stepOn(tr.clapMask, inBar)) this.clap(time, tr.drumsGain * 0.42);

    if (intensity >= 2 && stepOn(tr.hatMask, inBar + 2)) {
      this.hat(time, tr.drumsGain * 0.09 * tr.hatDrive, 7600);
    }

    if (intensity >= 1 && stepOn(tr.arpMask, inBar)) {
      const pattern = PATTERNS[tr.arpPattern] ?? PATTERNS[0];
      const pos = pattern[(step >> 1) % pattern.length];
      const semis = degreeToSemis(tr.scale, pos + lift / 12);
      const freq = semitoneFreq(BASS_BASE * Math.pow(2, tr.arpOctave), root + semis);

      this.tone(tr.arpWave, freq, time, dur * 0.6, tr.arpGain, tr.arpCutoff, tr.arpCutoff, tr.detune);
    }

    if (intensity >= 2 && inBar === 0) {
      if (tr.padVoicing === 0) {
        this.tone(tr.padWave, semitoneFreq(BASS_BASE * 2, root + 3), time, dur * 2, tr.padGain, 700, tr.padCutoff, 0);
        this.tone(tr.padWave, semitoneFreq(BASS_BASE * 2, root + 7), time, dur * 2, tr.padGain * 0.8, 700, tr.padCutoff, 0);
      } else if (tr.padVoicing === 1) {
        this.tone(tr.padWave, semitoneFreq(BASS_BASE * 2, root), time, dur * 2, tr.padGain, 700, tr.padCutoff, 0);
        this.tone(tr.padWave, semitoneFreq(BASS_BASE * 2, root + 7), time, dur * 2, tr.padGain * 0.85, 700, tr.padCutoff, 0);
        this.tone(tr.padWave, semitoneFreq(BASS_BASE * 4, root), time, dur * 2, tr.padGain * 0.6, 700, tr.padCutoff, 0);
      } else {
        this.tone(tr.padWave, semitoneFreq(BASS_BASE * 2, root + 3), time, dur * 2, tr.padGain, 700, tr.padCutoff, 0);
        this.tone(tr.padWave, semitoneFreq(BASS_BASE * 2, root + 8), time, dur * 2, tr.padGain * 0.9, 700, tr.padCutoff, 0);
      }
    }

    if (intensity >= 4 && inBar === 0) {
      let semis = 12;
      if (tr.leadMode === 1) semis = 7;
      else if (tr.leadMode === 2) semis = degreeToSemis(tr.scale, 2) + 12;

      this.tone(
        tr.leadWave,
        semitoneFreq(BASS_BASE * 4, root + semis + lift),
        time,
        dur * 2.4,
        tr.leadGain,
        900,
        tr.leadCutoff,
        tr.detune,
      );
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
    detune = 0,
  ): void {
    if (peak <= 0.0001) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (detune !== 0) osc.detune.setValueAtTime(detune, time);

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

  private kick(time: number, gain: number): void {
    if (gain <= 0.0001) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);

    pluck(g.gain, time, gain, 0.004, 0.16);
    osc.connect(g);
    g.connect(this.out);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private hat(time: number, gain: number, cut: number): void {
    if (gain <= 0.0001) return;

    const src = this.ctx.createBufferSource();
    src.buffer = getNoiseBuffer(this.ctx);

    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(cut, time);

    const g = this.ctx.createGain();
    pluck(g.gain, time, gain, 0.002, 0.045);

    src.connect(f);
    f.connect(g);
    g.connect(this.out);
    src.start(time);
    src.stop(time + 0.09);
  }

  private clap(time: number, gain: number): void {
    if (gain <= 0.0001) return;

    const src = this.ctx.createBufferSource();
    src.buffer = getNoiseBuffer(this.ctx);

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1900, time);
    f.Q.setValueAtTime(1.6, time);

    const g = this.ctx.createGain();
    pluck(g.gain, time, gain, 0.003, 0.11);

    src.connect(f);
    f.connect(g);
    g.connect(this.out);
    src.start(time);
    src.stop(time + 0.16);
  }
}
