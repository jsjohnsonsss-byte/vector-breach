import { Synth } from './Synth';
import { Sequencer } from './Sequencer';
import { AmbientDrone } from './AmbientDrone';
import { SampleRateGuard } from './SampleRateGuard';
import { BtLatency } from './BtLatency';
import { AudioLifecycle, type LifecycleTarget } from './AudioLifecycle';
import { intensityFor } from './AdaptiveLayers';
import { DEFAULT_TRACK, stepOn, type TrackDef } from './Track';
import { fade, glide, pluck } from './dsp/Envelope';
import { semitoneFreq } from './dsp/Pentatonic';

export type MusicMode = 'hub' | 'run';
export type LayerId = 'bass' | 'drums' | 'arp' | 'pad' | 'lead';

export interface AudioFrame {
  aiming: boolean;
  overdriveMult: number;
  running: boolean;
  dead: boolean;
  sector: number;
}

const FULL_CUTOFF = 16000;
const SLOW_CUTOFF = 340;
const DEAD_CUTOFF = 2600;

const PROGRESSIONS: number[][] = [
  [0, 0, 5, 3],
  [-2, -2, 3, 1],
  [3, 3, 8, 6],
  [-4, -4, 1, -1],
];

const ARP_DEGREES = [0, 3, 7, 10, 12, 10, 7, 3];

export class AudioEngine implements LifecycleTarget {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private synth: Synth | null = null;
  private seq: Sequencer | null = null;
  private drone: AmbientDrone | null = null;

  private readonly guard = new SampleRateGuard();
  private readonly lat = new BtLatency();

  private volMaster = 1;
  private volMusic = 0.35;
  private volSfx = 0.6;
  private mode: MusicMode = 'hub';
  private quality = 1;
  private seqRunning = false;
  private track: TrackDef = DEFAULT_TRACK;

  get ready(): boolean {
    return this.ctx !== null;
  }

  unlock(): void {
    if (this.ctx === null) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;

      const ctx = new Ctor();
      const master = ctx.createGain();
      const musicBus = ctx.createGain();
      const sfxBus = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(FULL_CUTOFF, ctx.currentTime);
      filter.Q.setValueAtTime(0.7, ctx.currentTime);

      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      musicBus.connect(filter);
      filter.connect(master);
      sfxBus.connect(master);
      master.connect(ctx.destination);

      this.ctx = ctx;
      this.master = master;
      this.musicBus = musicBus;
      this.sfxBus = sfxBus;
      this.musicFilter = filter;

      this.synth = new Synth(ctx, sfxBus);
      this.seq = new Sequencer(ctx, musicBus);
      this.seq.setTrack(this.track);
      this.drone = new AmbientDrone(ctx, musicBus);

      new AudioLifecycle(ctx, this).attach();
      this.applyVolumes(0.2);
    }

    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setTrack(track: TrackDef): void {
    this.track = track;
    this.seq?.setTrack(track);
  }

  getTrack(): TrackDef {
    return this.track;
  }

  /** Проигрывает два такта полного микса — для финальной проверки в студии. */
  previewAll(): void {
    this.unlock();

    const ctx = this.ctx;
    const out = this.musicBus;
    if (ctx === null || out === null) return;

    const tr = this.track;
    const t0 = ctx.currentTime + 0.05;
    const stepSec = 60 / Math.max(30, tr.bpm) / 4;
    const dur = stepSec * 3 * Math.max(0.3, tr.decay);
    const prog = PROGRESSIONS[0];
    const bars = 2;

    for (let bar = 0; bar < bars; bar++) {
      const root = prog[bar % 4] + tr.root;
      const barTime = t0 + bar * stepSec * 16;

      for (let s = 0; s < 16; s++) {
        const time = barTime + s * stepSec;

        if (s % 4 === 0) {
          this.prevTone(ctx, out, tr.bassWave, semitoneFreq(55, root), time, dur, tr.bassGain, tr.bassCutoff, tr.detune * 0.25);
        }
        if (stepOn(tr.kickMask, s)) this.prevKick(ctx, out, time, tr.drumsGain);
        if (stepOn(tr.hatMask, s)) this.prevHat(ctx, out, time, tr.drumsGain * 0.16 * tr.hatDrive);
        if (stepOn(tr.arpMask, s)) {
          const note = ARP_DEGREES[(s >> 1) % ARP_DEGREES.length];
          this.prevTone(
            ctx, out, tr.arpWave,
            semitoneFreq(55 * Math.pow(2, tr.arpOctave), root + note),
            time, dur * 0.6, tr.arpGain, tr.cutoff, tr.detune,
          );
        }
      }

      this.prevTone(ctx, out, tr.padWave, semitoneFreq(110, root + 3), barTime, dur * 4, tr.padGain, tr.cutoff * 0.6, 0);
      this.prevTone(ctx, out, tr.padWave, semitoneFreq(110, root + 7), barTime, dur * 4, tr.padGain * 0.8, tr.cutoff * 0.6, 0);
      this.prevTone(ctx, out, tr.leadWave, semitoneFreq(220, root + 12), barTime, dur * 3, tr.leadGain, tr.leadCutoff, tr.detune);
    }
  }

  preview(layer: LayerId): void {
    this.unlock();

    const ctx = this.ctx;
    const out = this.musicBus;
    if (ctx === null || out === null) return;

    const tr = this.track;
    const t0 = ctx.currentTime + 0.02;
    const stepSec = 60 / Math.max(30, tr.bpm) / 4;
    const root = tr.root;
    const dur = stepSec * 3 * Math.max(0.3, tr.decay);

    if (layer === 'bass') {
      for (let i = 0; i < 4; i++) {
        this.prevTone(ctx, out, tr.bassWave, semitoneFreq(55, root), t0 + i * stepSec * 4, dur, tr.bassGain, tr.bassCutoff, tr.detune * 0.25);
      }
      return;
    }

    if (layer === 'drums') {
      for (let i = 0; i < 4; i++) {
        this.prevKick(ctx, out, t0 + i * stepSec * 4, tr.drumsGain);
        this.prevHat(ctx, out, t0 + i * stepSec * 4 + stepSec * 2, tr.drumsGain * 0.16 * tr.hatDrive);
      }
      return;
    }

    if (layer === 'arp') {
      const deg = [0, 3, 7, 10];
      for (let i = 0; i < 8; i++) {
        this.prevTone(
          ctx, out, tr.arpWave,
          semitoneFreq(55 * Math.pow(2, tr.arpOctave), root + deg[i % 4]),
          t0 + i * stepSec * 2, dur * 0.6, tr.arpGain, tr.cutoff, tr.detune,
        );
      }
      return;
    }

    if (layer === 'pad') {
      this.prevTone(ctx, out, tr.padWave, semitoneFreq(110, root + 3), t0, dur * 3, tr.padGain, tr.cutoff * 0.6, 0);
      this.prevTone(ctx, out, tr.padWave, semitoneFreq(110, root + 7), t0, dur * 3, tr.padGain * 0.8, tr.cutoff * 0.6, 0);
      return;
    }

    this.prevTone(ctx, out, tr.leadWave, semitoneFreq(220, root + 12), t0, dur * 3, tr.leadGain, tr.leadCutoff, tr.detune);
  }

  private prevTone(
    ctx: AudioContext,
    out: AudioNode,
    type: OscillatorType,
    freq: number,
    time: number,
    dur: number,
    peak: number,
    cutoff: number,
    detune: number,
  ): void {
    if (peak <= 0.0001) return;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (detune !== 0) osc.detune.setValueAtTime(detune, time);

    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, time);
    f.Q.setValueAtTime(5, time);

    pluck(g.gain, time, peak, 0.01, dur);
    osc.connect(f);
    f.connect(g);
    g.connect(out);
    osc.start(time);
    osc.stop(time + dur + 0.08);
  }

  private prevKick(ctx: AudioContext, out: AudioNode, time: number, gain: number): void {
    if (gain <= 0.0001) return;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);

    pluck(g.gain, time, gain, 0.004, 0.16);
    osc.connect(g);
    g.connect(out);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private prevHat(ctx: AudioContext, out: AudioNode, time: number, gain: number): void {
    if (gain <= 0.0001) return;

    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);

    let s = 0x2468ace;
    for (let i = 0; i < len; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      data[i] = (s / 4294967296) * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(7000, time);

    const g = ctx.createGain();
    pluck(g.gain, time, gain, 0.002, 0.045);

    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(time);
    src.stop(time + 0.09);
  }

  setVolumes(masterPercent: number, musicPercent: number, sfxPercent: number): void {
    this.volMaster = clamp01(masterPercent / 100);
    this.volMusic = clamp01(musicPercent / 100) * 0.5;
    this.volSfx = clamp01(sfxPercent / 100) * 0.6;
    this.applyVolumes(0.08);
  }

  setBtOffsetMs(ms: number): void {
    this.lat.setOffsetMs(ms);
  }

  setMode(mode: MusicMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.seq?.stop();
    this.seqRunning = false;
    this.drone?.stop();
  }

  update(dtMs: number, frame: AudioFrame): void {
    this.quality = this.guard.push(dtMs);

    const ctx = this.ctx;
    if (ctx === null) return;

    const filter = this.musicFilter;
    if (filter !== null) {
      const target = frame.aiming ? SLOW_CUTOFF : frame.dead ? DEAD_CUTOFF : FULL_CUTOFF;
      glide(filter.frequency, ctx.currentTime, target, 0.12);
    }

    if (this.mode === 'run' && frame.running && !frame.dead) {
      this.drone?.stop();
      if (this.seq !== null) {
        if (!this.seqRunning) {
          this.seq.setSector(frame.sector);
          this.seq.start();
          this.seqRunning = true;
        }
        this.seq.tick(intensityFor(frame.overdriveMult, this.quality));
      }
      return;
    }

    if (this.seqRunning) {
      this.seq?.stop();
      this.seqRunning = false;
    }

    if (this.mode === 'hub') this.drone?.start();
    else this.drone?.stop();
  }

  kill(comboIndex: number): void {
    this.synth?.kill(comboIndex, this.now());
  }

  parry(): void {
    this.synth?.parry(this.now());
  }

  dash(): void {
    this.synth?.dash(this.now());
  }

  pulse(): void {
    this.synth?.pulse(this.now());
  }

  cooldownClick(): void {
    this.synth?.cooldownClick(this.now());
  }

  hurt(): void {
    this.synth?.hurt(this.now());
  }

  death(): void {
    this.synth?.death(this.now());
  }

  card(): void {
    this.synth?.card(this.now());
  }

  sector(): void {
    this.synth?.sector(this.now());
  }

  ui(): void {
    this.synth?.ui(this.now());
  }

  private now(): number {
    const ctx = this.ctx;
    if (ctx === null) return 0;
    return ctx.currentTime + this.lat.offsetSec;
  }

  private applyVolumes(seconds: number): void {
    const ctx = this.ctx;
    const master = this.master;
    const music = this.musicBus;
    const sfx = this.sfxBus;
    if (ctx === null || master === null || music === null || sfx === null) return;

    const t = ctx.currentTime;
    fade(master.gain, t, Math.max(0.0001, this.volMaster), seconds);
    fade(music.gain, t, this.volMusic, seconds);
    fade(sfx.gain, t, this.volSfx, seconds);
  }

  duck(on: boolean): void {
    const ctx = this.ctx;
    const master = this.master;
    if (ctx === null || master === null) return;
    fade(master.gain, ctx.currentTime, on ? 0.0001 : this.volMaster, 0.1);
  }

  suspend(): void {
    this.seq?.stop();
    this.seqRunning = false;
  }

  resume(): void {
    // старт на ближайшем кадре делает update()
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
