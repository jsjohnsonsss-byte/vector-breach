import type { AudioEngine, LayerId } from '@vb/audio';
import { cloneTrack, stepOn, type TrackDef } from '@vb/audio';
import { DEFAULT_TRACK } from '@vb/audio';
import { card, numberField, panel, title } from './ui';

const KEY = 'vb.music.v1';

const WAVES: OscillatorType[] = ['sine', 'triangle', 'square', 'sawtooth'];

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

    // Финальное прослушивание всего микса.
    const full = document.createElement('button');
    full.textContent = '▶ ПРОСЛУШАТЬ ВСЁ';
    full.style.cssText = [
      'width:100%', 'padding:13px', 'margin-bottom:12px', 'border-radius:9px',
      'background:rgba(0,40,52,0.5)', 'border:1.5px solid rgba(0,255,156,0.75)',
      'color:#00FF9C', 'font:700 12px/1 ui-monospace,monospace',
      'letter-spacing:0.16em', 'cursor:pointer',
    ].join(';');
    full.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.audio.previewAll();
    });
    this.root.appendChild(full);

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
      numberField('Свинг, %', this.track.swing, 0, 60, 2, (v) => {
        this.track.swing = v;
        this.persist();
      }),
    );
    base.appendChild(
      numberField('Расстройка, центы', this.track.detune, 0, 40, 1, (v) => {
        this.track.detune = v;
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

    this.root.appendChild(panel('СЛОИ И ТЕМБРЫ'));

    const layers: Array<{
      id: LayerId;
      label: string;
      gainVal: number;
      gain: (v: number) => void;
      waveVal: OscillatorType;
      wave: (w: OscillatorType) => void;
    }> = [
      { id: 'bass', label: 'БАС', gainVal: this.track.bassGain, gain: (v) => (this.track.bassGain = v), waveVal: this.track.bassWave, wave: (w) => (this.track.bassWave = w) },
      { id: 'drums', label: 'УДАРНЫЕ', gainVal: this.track.drumsGain, gain: (v) => (this.track.drumsGain = v), waveVal: 'square', wave: () => undefined },
      { id: 'arp', label: 'АРПЕДЖИО', gainVal: this.track.arpGain, gain: (v) => (this.track.arpGain = v), waveVal: this.track.arpWave, wave: (w) => (this.track.arpWave = w) },
      { id: 'pad', label: 'ПОДЛОЖКА', gainVal: this.track.padGain, gain: (v) => (this.track.padGain = v), waveVal: this.track.padWave, wave: (w) => (this.track.padWave = w) },
      { id: 'lead', label: 'ВЕДОМАЯ', gainVal: this.track.leadGain, gain: (v) => (this.track.leadGain = v), waveVal: this.track.leadWave, wave: (w) => (this.track.leadWave = w) },
    ];

    for (const l of layers) {
      const box = card();

      const head = document.createElement('div');
      head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px';
      head.appendChild(title(l.label, '#00F3FF'));

      const playBtn = document.createElement('button');
      playBtn.textContent = '▶ СЛОЙ';
      playBtn.style.cssText = [
        'padding:6px 9px', 'border-radius:6px', 'background:transparent',
        'border:1px solid rgba(0,255,156,0.6)', 'color:#00FF9C',
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.08em', 'cursor:pointer',
      ].join(';');
      playBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.audio.preview(l.id);
      });
      head.appendChild(playBtn);

      box.appendChild(head);
      box.appendChild(this.slider('Громкость', l.gainVal, (v) => l.gain(v)));

      if (l.id !== 'drums') {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:5px;margin-top:8px;flex-wrap:wrap';

        for (const w of WAVES) {
          const active = l.waveVal === w;
          const b = document.createElement('button');
          b.textContent = w.toUpperCase();
          b.style.cssText = [
            'flex:1 0 22%', 'padding:6px 4px', 'border-radius:5px', 'cursor:pointer',
            'background:transparent',
            `border:1px solid ${active ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.16)'}`,
            `color:${active ? '#00F3FF' : 'rgba(191,239,245,0.5)'}`,
            'font:700 7px/1 ui-monospace,monospace',
          ].join(';');
          b.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            l.wave(w);
            this.persist();
            this.render();
          });
          row.appendChild(b);
        }

        box.appendChild(row);
      }

      this.root.appendChild(box);
    }

    this.root.appendChild(panel('ЧАСТОТЫ СРЕЗА'));
    const cut = card();
    cut.appendChild(
      numberField('Фильтр арпеджио, Гц', this.track.cutoff, 200, 8000, 50, (v) => {
        this.track.cutoff = v;
        this.persist();
      }),
    );
    cut.appendChild(
      numberField('Фильтр баса, Гц', this.track.bassCutoff, 100, 2000, 20, (v) => {
        this.track.bassCutoff = v;
        this.persist();
      }),
    );
    cut.appendChild(
      numberField('Фильтр ведомой, Гц', this.track.leadCutoff, 300, 8000, 50, (v) => {
        this.track.leadCutoff = v;
        this.persist();
      }),
    );
    cut.appendChild(
      numberField('Дребезг хэтов, ×10', Math.round(this.track.hatDrive * 10), 4, 20, 1, (v) => {
        this.track.hatDrive = v / 10;
        this.persist();
      }),
    );
    this.root.appendChild(cut);

    this.root.appendChild(panel('ШАГИ · БОЧКА'));
    this.root.appendChild(this.grid(this.track.kickMask, (m) => {
      this.track.kickMask = m;
      this.persist();
    }));

    this.root.appendChild(panel('ШАГИ · ХЭТ'));
    this.root.appendChild(this.grid(this.track.hatMask, (m) => {
      this.track.hatMask = m;
      this.persist();
    }));

    this.root.appendChild(panel('ШАГИ · АРПЕДЖИО'));
    this.root.appendChild(this.grid(this.track.arpMask, (m) => {
      this.track.arpMask = m;
      this.persist();
    }));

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
    note.textContent = '«ПРОСЛУШАТЬ ВСЁ» играет два такта полного микса. «СЛОЙ» — только один слой.';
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
