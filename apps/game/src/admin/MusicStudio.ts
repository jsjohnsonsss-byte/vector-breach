import type { AudioEngine } from '@vb/audio';
import { cloneTrack, stepOn, type TrackDef } from '@vb/audio';
import { DEFAULT_TRACK } from '@vb/audio';
import { card, numberField, panel, title } from './ui';

const KEY = 'vb.music.v1';

function loadTrack(): TrackDef {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return cloneTrack(DEFAULT_TRACK);
    const p = JSON.parse(raw) as Partial<TrackDef>;
    return { ...cloneTrack(DEFAULT_TRACK), ...p };
  } catch {
    return cloneTrack(DEFAULT_TRACK);
  }
}

/**
 * Студия: BPM, тональность, слои, фильтр и пошаговые маски.
 * Любое изменение сразу применяется к играющему треку.
 */
export class MusicStudio {
  private readonly root: HTMLDivElement;
  private track: TrackDef;
  private readonly audio: AudioEngine;

  constructor(audio: AudioEngine) {
    this.audio = audio;
    this.track = loadTrack();
    this.audio.setTrack(this.track);
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.track));
    } catch {
      // приватный режим
    }
    this.audio.setTrack(this.track);
  }

  private render(): void {
    this.root.textContent = '';

    this.root.appendChild(panel('ТЕМП И ТОНАЛЬНОСТЬ'));
    const base = card();
    base.appendChild(title(this.track.name, '#00F3FF'));

    base.appendChild(
      numberField('BPM', this.track.bpm, 60, 180, 1, (v) => {
        this.track.bpm = v;
        this.persist();
      }),
    );
    base.appendChild(
      numberField('Корень, полутонов', this.track.root, -12, 12, 1, (v) => {
        this.track.root = v;
        this.persist();
      }),
    );
    base.appendChild(
      numberField('Октава арпеджио', this.track.arpOctave, 1, 3, 1, (v) => {
        this.track.arpOctave = v;
        this.persist();
      }),
    );
    base.appendChild(
      numberField('Затухание, ×10', Math.round(this.track.decay * 10), 3, 30, 1, (v) => {
        this.track.decay = v / 10;
        this.persist();
      }),
    );
    this.root.appendChild(base);

    this.root.appendChild(panel('СЛОИ'));
    const mix = card();
    mix.appendChild(this.slider('Бас', this.track.bassGain, (v) => (this.track.bassGain = v)));
    mix.appendChild(this.slider('Ударные', this.track.drumsGain, (v) => (this.track.drumsGain = v)));
    mix.appendChild(this.slider('Арпеджио', this.track.arpGain, (v) => (this.track.arpGain = v)));
    mix.appendChild(this.slider('Подложка', this.track.padGain, (v) => (this.track.padGain = v)));
    mix.appendChild(this.slider('Ведомая тема', this.track.leadGain, (v) => (this.track.leadGain = v)));
    mix.appendChild(
      numberField('Срез фильтра, Гц', this.track.cutoff, 200, 6000, 50, (v) => {
        this.track.cutoff = v;
        this.persist();
      }),
    );
    this.root.appendChild(mix);

    this.root.appendChild(panel('ШАГИ · БОЧКА'));
    this.root.appendChild(
      this.grid(this.track.kickMask, (mask) => {
        this.track.kickMask = mask;
        this.persist();
      }),
    );

    this.root.appendChild(panel('ШАГИ · ХЭТ'));
    this.root.appendChild(
      this.grid(this.track.hatMask, (mask) => {
        this.track.hatMask = mask;
        this.persist();
      }),
    );

    this.root.appendChild(panel('ШАГИ · АРПЕДЖИО'));
    this.root.appendChild(
      this.grid(this.track.arpMask, (mask) => {
        this.track.arpMask = mask;
        this.persist();
      }),
    );

    const reset = document.createElement('button');
    reset.textContent = 'СБРОСИТЬ ТРЕК';
    reset.style.cssText = [
      'width:100%', 'margin-top:14px', 'padding:11px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(255,0,85,0.5)',
      'color:#FF0055', 'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    reset.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.track = cloneTrack(DEFAULT_TRACK);
      this.persist();
      this.render();
    });
    this.root.appendChild(reset);

    const note = document.createElement('div');
    note.textContent = 'Изменения слышны сразу: трек применяется без перезапуска.';
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.35);font:9px/1.4 ui-monospace,monospace';
    this.root.appendChild(note);
  }

  private slider(label: string, value: number, set: (v: number) => void): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:9px;margin-top:8px';

    const cap = document.createElement('div');
    cap.textContent = label;
    cap.style.cssText = 'flex:1;color:rgba(191,239,245,0.6);font:10px/1 ui-monospace,monospace';

    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '50';
    input.step = '1';
    input.value = String(Math.round(value * 100));
    input.style.cssText = 'flex:1.2;accent-color:#00F3FF;height:20px';

    const val = document.createElement('div');
    val.textContent = `${Math.round(value * 100)}%`;
    val.style.cssText = 'min-width:40px;text-align:right;color:#00F3FF;font:10px/1 ui-monospace,monospace';

    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    input.addEventListener('input', () => {
      const v = Number(input.value) / 100;
      val.textContent = `${Math.round(v * 100)}%`;
      set(v);
      this.persist();
    });

    row.appendChild(cap);
    row.appendChild(input);
    row.appendChild(val);
    return row;
  }

  private grid(mask: number, set: (mask: number) => void): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:grid;grid-template-columns:repeat(16,1fr);gap:2px';

    for (let i = 0; i < 16; i++) {
      const on = stepOn(mask, i);
      const b = document.createElement('button');
      b.textContent = on ? '●' : '·';
      b.style.cssText = [
        'aspect-ratio:1', 'padding:0', 'border-radius:3px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${on ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.15)'}`,
        `color:${on ? '#00F3FF' : 'rgba(191,239,245,0.3)'}`,
        'font:8px/1 ui-monospace,monospace',
      ].join(';');
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        set(mask ^ (1 << i));
        this.render();
      });
      wrap.appendChild(b);
    }

    return wrap;
  }
}
