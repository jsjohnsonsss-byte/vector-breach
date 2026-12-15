import { Synth } from './Synth';
import { Sequencer } from './Sequencer';
import { SampleRateGuard } from './SampleRateGuard';
import { BtLatency } from './BtLatency';
import { AudioLifecycle, type LifecycleTarget } from './AudioLifecycle';
import { intensityFor } from './AdaptiveLayers';

import { stepOn, type TrackDef } from './Track';
import { DEFAULT_TRACK } from './Presets';

import { getTrackLibrary } from './TrackLibrary';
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

function degSemis(scale: number, degree: number): number {
  const arr = SCALES[scale] ?? SCALES[0];
  const oct = Math.floor(degree / arr.length);
  const idx = ((degree % arr.length) + arr.length) % arr.length;
  return arr[idx] + oct * 12;
}

/** Единственный аудиодвижок. Регистрирует себя для экранов выбора музыки. */
export class AudioEngine implements LifecycleTarget {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private synth: Synth | null = null;
  private seq: Sequencer | null = null;

  private readonly guard = new SampleRateGuard();
  private readonly lat = new BtLatency();
  private readonly library = getTrackLibrary();

  private volMaster = 1;
  private volMusic = 0.35;
  private volSfx = 0.6;
  private mode: MusicMode = 'hub';
  private quality = 1;
  private seqRunning = false;
  private track: TrackDef = DEFAULT_TRACK;
  private lastTrackId = '';

  constructor() {
    sharedEngine = this;
  }

  get ready(): boolean {
    return this.ctx !== null;
  }

  get currentTrack(): TrackDef {
    return this.track;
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
      this.applyLibraryTrack(true);

      new AudioLifecycle(ctx, this).attach();
      this.applyVolumes(0.2);
    }

    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Перечитать трек из библиотеки (после смены сложности или выбора). */
  applyLibraryTrack(force = false): void {
    const next = this.library.resolveActive();
    if (!force && next.id === this.lastTrackId && next.bpm === this.track.bpm) return;

    this.lastTrackId = next.id;
    this.track = next;
    this.seq?.setTrack(next);
  }

  setTrack(track: TrackDef): void {
    this.track = track;
    this.seq?.setTrack(track);
  }

  getTrack(): TrackDef {
    return this.track;
  }

  /** Предпрослушивание произвольного трека: два такта. */
  previewTrack(track: TrackDef): void {
    this.unlock();

    const ctx = this.ctx;
    const out = this.musicBus;
    if (ctx === null || out === null) return;

    const t0 = ctx.currentTime + 0.05;
    const stepSec = 60 / Math.max(30, track.bpm) / 4;
    const dur = stepSec * 3 * Math.max(0.3, track.decay);
    const prog = PROGRESSIONS[0];

    for (let bar = 0; bar < 2; bar++) {
      const root = prog[bar % 4] + track.root;
      const barTime = t0 + bar * stepSec * 16;

      for (let s = 0; s < 16; s++) {
        const time = barTime + s * stepSec;

        if (s % 4 === 0) {
          this.prevTone(ctx, out, track.bassWave, semitoneFreq(55, root), time, dur, track.bassGain, track.bassCutoff, track.detune * 0.25);
        }
        if (stepOn(track.kickMask, s)) this.prevKick(ctx, out, time, track.drumsGain);
        if (stepOn(track.hatMask, s)) this.prevHat(ctx, out, time, track.drumsGain * 0.16 * track.hatDrive, 7000);
        if (stepOn(track.openHatMask, s)) this.prevHat(ctx, out, time, track.drumsGain * 0.12 * track.hatDrive, 5200);
        if (stepOn(track.clapMask, s)) this.prevHat(ctx, out, time, track.drumsGain * 0.4, 1900);
        if (stepOn(track.arpMask, s)) {
          const pattern = PATTERNS[track.arpPattern] ?? PATTERNS[0];
          const pos = pattern[(s >> 1) % pattern.length];
          const semis = degSemis(track.scale, pos);
          this.prevTone(
            ctx, out, track.arpWave,
            semitoneFreq(55 * Math.pow(2, track.arpOctave), root + semis),
            time, dur * 0.6, track.arpGain, track.arpCutoff, track.detune,
          );
        }
      }

      this.prevTone(ctx, out, track.padWave, semitoneFreq(110, root + 3), barTime, dur * 4, track.padGain, track.padCutoff, 0);
      this.prevTone(ctx, out, track.padWave, semitoneFreq(110, root + 7), barTime, dur * 4, track.padGain * 0.85, track.padCutoff, 0);
      this.prevTone(ctx, out, track.leadWave, semitoneFreq(220, root + 12), barTime, dur * 3, track.leadGain, track.leadCutoff, track.detune);
    }
  }

  previewAll(): void {
    this.previewTrack(this.track);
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
        this.prevHat(ctx, out, t0 + i * stepSec * 4 + stepSec * 2, tr.drumsGain * 0.16 * tr.hatDrive, 7000);
      }
      return;
    }

    if (layer === 'arp') {
      const pattern = PATTERNS[tr.arpPattern] ?? PATTERNS[0];
      for (let i = 0; i < 8; i++) {
        const semis = degSemis(tr.scale, pattern[i % pattern.length]);
        this.prevTone(
          ctx, out, tr.arpWave,
          semitoneFreq(55 * Math.pow(2, tr.arpOctave), root + semis),
          t0 + i * stepSec * 2, dur * 0.6, tr.arpGain, tr.arpCutoff, tr.detune,
        );
      }
      return;
    }

    if (layer === 'pad') {
      this.prevTone(ctx, out, tr.padWave, semitoneFreq(110, root + 3), t0, dur * 3, tr.padGain, tr.padCutoff, 0);
      this.prevTone(ctx, out, tr.padWave, semitoneFreq(110, root + 7), t0, dur * 3, tr.padGain * 0.85, tr.padCutoff, 0);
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

  private prevHat(ctx: AudioContext, out: AudioNode, time: number, gain: number, cut: number): void {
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
    f.frequency.setValueAtTime(cut, time);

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
      this.applyLibraryTrack();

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

let sharedEngine: AudioEngine | null = null;

export function getSharedAudio(): AudioEngine | null {
  return sharedEngine;
}
