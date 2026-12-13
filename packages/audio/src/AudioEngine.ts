import { Synth } from './Synth';
import { Sequencer } from './Sequencer';
import { AmbientDrone } from './AmbientDrone';
import { SampleRateGuard } from './SampleRateGuard';
import { BtLatency } from './BtLatency';
import { AudioLifecycle, type LifecycleTarget } from './AudioLifecycle';
import { intensityFor } from './AdaptiveLayers';
import { fade, glide } from './dsp/Envelope';

export type MusicMode = 'hub' | 'run';

export interface AudioFrame {
  /** Игрок прицеливается — музыка глушится фильтром. */
  aiming: boolean;
  /** Множитель Перегрева (1.0 … 12.0). */
  overdriveMult: number;
  /** Бой идёт: музыка играет, даже если открыт выбор карт. */
  running: boolean;
  /** Игрок мёртв — музыка приглушается и останавливается. */
  dead: boolean;
  /** Номер сектора: задаёт тональность. */
  sector: number;
}

const FULL_CUTOFF = 16000;
const SLOW_CUTOFF = 340;
const DEAD_CUTOFF = 2600;

/**
 * Единая точка доступа к звуку. Граф создаётся при первом касании:
 * до этого AudioContext не существует (требование WebView).
 * Музыка запускается сама при первом же кадре боя — это же лечит
 * случай «Заново после проигрыша», когда раньше трек молчал.
 */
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
      this.drone = new AmbientDrone(ctx, musicBus);

      new AudioLifecycle(ctx, this).attach();
      this.applyVolumes(0.2);
    }

    if (this.ctx.state === 'suspended') void this.ctx.resume();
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

    // Секвенсор перезапустится сам из update() — без ручного старта.
    this.seq?.stop();
    this.seqRunning = false;
    this.drone?.stop();
  }

  /** Покадровое обновление: слои, фильтр, деградация. */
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

  // — События боя —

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

  // — Служебное —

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
    // Старт музыки делает update() на ближайшем кадре.
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
