import {
  PRESETS,
  cloneTrack,
  getSharedAudio,
  getTrackLibrary,
  sanitizeTrack,
  stepOn,
  type TrackDef,
  type Wave,
} from '@vb/audio';
import { btn, cardEl, numField, sectionTitle, sliderRow } from '../ui/kit';

const WAVES: Wave[] = ['sine', 'triangle', 'square', 'sawtooth'];

/** Конструктор трека: темп, лад, слои, шаги, библиотека. */
export class MusicStudio {
  private readonly root: HTMLDivElement;
  private track: TrackDef;
  private status = '';
  private statusOk = true;

  constructor() {
    const lib = getTrackLibrary();
    const assigned = lib.assignedId(lib.activeDifficulty);
    const found = assigned === '' ? null : lib.find(assigned);
    this.track = found === null ? cloneTrack(PRESETS[0]) : cloneTrack(found);
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  private say(text: string, ok: boolean): void {
    this.status = text;
    this.statusOk = ok;
    this.render();
  }

  private fix(): void {
    this.track = sanitizeTrack(this.track);
  }

  private render(): void {
    this.root.textContent = '';
    const lib = getTrackLibrary();
    const t = this.track;

    const head = cardEl('ТЕКУЩИЙ ТРЕК');
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:6px;align-items:center';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = t.name;
    nameInput.maxLength = 28;
    nameInput.style.cssText = [
      'flex:1', 'min-width:0', 'padding:8px 10px', 'border-radius:7px',
      'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.25)',
      'color:#00F3FF', 'font:700 11px/1.2 ui-monospace,monospace', 'outline:none',
    ].join(';');
    nameInput.addEventListener('pointerdown', (e) => e.stopPropagation());
    nameInput.addEventListener('input', () => {
      this.track.name = nameInput.value.slice(0, 28);
    });

    const play = document.createElement('button');
    play.textContent = '▶ ВСЁ';
    play.style.cssText = [
      'padding:8px 10px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,255,156,0.6)', 'color:#00FF9C',
      'font:700 9px/1 ui-monospace,monospace', 'cursor:pointer',
    ].join(';');
    play.addEventListener('click', (e) => {
      e.stopPropagation();
      getSharedAudio()?.previewTrack(this.track);
    });

    row.appendChild(nameInput);
    row.appendChild(play);
    head.appendChild(row);

    const meta = document.createElement('div');
    meta.textContent = `${t.custom ? 'СВОЯ СБОРКА' : 'ПРЕСЕТ'} · ${t.id}`;
    meta.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.35);font:8px/1.2 ui-monospace,monospace';
    head.appendChild(meta);
    this.root.appendChild(head);

    this.root.appendChild(sectionTitle('ТЕМП И ЛАД'));
    const tempo = cardEl();

    tempo.appendChild(numField('BPM', t.bpm, 40, 200, 1, (v) => { t.bpm = v; this.fix(); }));
    tempo.appendChild(numField('Корень, полутоны', t.root, -24, 24, 1, (v) => { t.root = v; this.fix(); }));
    tempo.appendChild(numField('Лад 0…3', t.scale, 0, 3, 1, (v) => { t.scale = v; this.fix(); }));
    tempo.appendChild(numField('Свинг, %', t.swing, 0, 60, 2, (v) => { t.swing = v; this.fix(); }));
    tempo.appendChild(numField('Расстройка, центы', t.detune, 0, 45, 1, (v) => { t.detune = v; this.fix(); }));
    tempo.appendChild(numField('Затухание, ×10', Math.round(t.decay * 10), 3, 30, 1, (v) => { t.decay = v / 10; this.fix(); }));
    tempo.appendChild(numField('Октава арпеджио', t.arpOctave, 1, 4, 1, (v) => { t.arpOctave = v; this.fix(); }));
    tempo.appendChild(numField('Рисунок арпеджио 0…3', t.arpPattern, 0, 3, 1, (v) => { t.arpPattern = v; this.fix(); }));
    tempo.appendChild(numField('Голос подложки 0…2', t.padVoicing, 0, 2, 1, (v) => { t.padVoicing = v; this.fix(); }));
    tempo.appendChild(numField('Голос ведомой 0…2', t.leadMode, 0, 2, 1, (v) => { t.leadMode = v; this.fix(); }));
    tempo.appendChild(numField('Дребезг хэтов, ×10', Math.round(t.hatDrive * 10), 2, 25, 1, (v) => { t.hatDrive = v / 10; this.fix(); }));
    this.root.appendChild(tempo);

    this.root.appendChild(sectionTitle('СЛОИ'));
    this.root.appendChild(this.layer('БАС', 'bass'));
    this.root.appendChild(this.layer('АРПЕДЖИО', 'arp'));
    this.root.appendChild(this.layer('ПОДЛОЖКА', 'pad'));
    this.root.appendChild(this.layer('ВЕДОМАЯ', 'lead'));

    const drums = cardEl('УДАРНЫЕ');
    drums.appendChild(
      sliderRow('Громкость', 0, 60, 1, Math.round(t.drumsGain * 100), (v) => `${v}%`, (v) => {
        t.drumsGain = v / 100;
        this.fix();
      }),
    );
    this.root.appendChild(drums);

    this.root.appendChild(sectionTitle('ШАГИ'));
    this.root.appendChild(this.grid('БОЧКА', () => t.kickMask, (m) => { t.kickMask = m; }));
    this.root.appendChild(this.grid('ХЭТ', () => t.hatMask, (m) => { t.hatMask = m; }));
    this.root.appendChild(this.grid('ОТКРЫТЫЙ ХЭТ', () => t.openHatMask, (m) => { t.openHatMask = m; }));
    this.root.appendChild(this.grid('КЛЭП', () => t.clapMask, (m) => { t.clapMask = m; }));
    this.root.appendChild(this.grid('АРПЕДЖИО', () => t.arpMask, (m) => { t.arpMask = m; }));

    this.root.appendChild(sectionTitle('БИБЛИОТЕКА'));
    const presets = cardEl('ПРЕСЕТЫ');
    for (const p of PRESETS) presets.appendChild(this.libRow(p.name, p.id, false));
    this.root.appendChild(presets);

    const own = lib.all().filter((x) => x.custom);
    if (own.length > 0) {
      const box = cardEl('ВАШИ СБОРКИ');
      for (const c of own) box.appendChild(this.libRow(c.name, c.id, true));
      this.root.appendChild(box);
    }

    this.root.appendChild(sectionTitle('ДЕЙСТВИЯ'));
    const actions = cardEl();

    const save = btn('СОХРАНИТЬ В БИБЛИОТЕКУ', () => {
      const saved = lib.saveCustom(this.track);
      this.track = saved;
      this.say(`сохранено: ${saved.name}`, true);
    }, { width: '100%' });
    actions.appendChild(save);

    const assign = btn('НАЗНАЧИТЬ НА АКТИВНУЮ СЛОЖНОСТЬ', () => {
      const saved = lib.saveCustom(this.track);
      this.track = saved;
      lib.assign(lib.activeDifficulty, saved.id);
      getSharedAudio()?.applyLibraryTrack(true);
      this.say(`назначено на сложность ${lib.activeDifficulty}`, true);
    }, { width: '100%' });
    assign.style.marginTop = '7px';
    actions.appendChild(assign);

    if (this.track.custom) {
      const del = btn('УДАЛИТЬ ИЗ БИБЛИОТЕКИ', () => {
        const ok = lib.deleteCustom(this.track.id);
        if (ok) this.track = cloneTrack(PRESETS[0]);
        this.say(ok ? 'удалено' : 'нечего удалять', ok);
      }, { danger: true, width: '100%' });
      del.style.marginTop = '7px';
      actions.appendChild(del);
    }

    this.root.appendChild(actions);

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText = [
      'margin-top:10px', 'min-height:12px',
      `color:${this.statusOk ? 'rgba(0,255,156,0.8)' : 'rgba(255,0,85,0.8)'}`,
      'font:9px/1.4 ui-monospace,monospace',
    ].join(';');
    this.root.appendChild(status);
  }

  private layer(label: string, id: 'bass' | 'arp' | 'pad' | 'lead'): HTMLDivElement {
    const t = this.track;
    const box = cardEl(label);

    const gain = id === 'bass' ? t.bassGain : id === 'arp' ? t.arpGain : id === 'pad' ? t.padGain : t.leadGain;
    const wave = id === 'bass' ? t.bassWave : id === 'arp' ? t.arpWave : id === 'pad' ? t.padWave : t.leadWave;
    const cut = id === 'bass' ? t.bassCutoff : id === 'arp' ? t.arpCutoff : id === 'pad' ? t.padCutoff : t.leadCutoff;

    box.appendChild(
      sliderRow('Громкость', 0, 45, 1, Math.round(gain * 100), (v) => `${v}%`, (v) => {
        const g = v / 100;
        if (id === 'bass') t.bassGain = g;
        else if (id === 'arp') t.arpGain = g;
        else if (id === 'pad') t.padGain = g;
        else t.leadGain = g;
        this.fix();
      }),
    );

    box.appendChild(
      numField('Срез, Гц', Math.round(cut), 60, 8000, 20, (v) => {
        if (id === 'bass') t.bassCutoff = v;
        else if (id === 'arp') t.arpCutoff = v;
        else if (id === 'pad') t.padCutoff = v;
        else t.leadCutoff = v;
        this.fix();
      }),
    );

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:5px;margin-top:7px;flex-wrap:wrap';

    for (const w of WAVES) {
      const active = wave === w;
      const b = document.createElement('button');
      b.textContent = w.toUpperCase();
      b.style.cssText = [
        'flex:1 0 22%', 'padding:6px 4px', 'border-radius:5px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${active ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.16)'}`,
        `color:${active ? '#00F3FF' : 'rgba(191,239,245,0.5)'}`,
        'font:700 7px/1 ui-monospace,monospace',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (id === 'bass') t.bassWave = w;
        else if (id === 'arp') t.arpWave = w;
        else if (id === 'pad') t.padWave = w;
        else t.leadWave = w;
        this.render();
      });
      row.appendChild(b);
    }

    box.appendChild(row);

    const play = document.createElement('button');
    play.textContent = '▶ СЛОЙ';
    play.style.cssText = [
      'width:100%', 'margin-top:7px', 'padding:7px', 'border-radius:6px',
      'background:transparent', 'border:1px solid rgba(0,255,156,0.5)',
      'color:#00FF9C', 'font:700 8px/1 ui-monospace,monospace', 'cursor:pointer',
    ].join(';');
    play.addEventListener('click', (e) => {
      e.stopPropagation();
      const audio = getSharedAudio();
      if (audio === null) return;
      audio.setTrack(this.track);
      audio.preview(id);
    });
    box.appendChild(play);

    return box;
  }

  private grid(
    label: string,
    get: () => number,
    set: (mask: number) => void,
  ): HTMLDivElement {
    const box = cardEl(label);
    const mask = get();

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
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        set(get() ^ (1 << i));
        this.render();
      });
      wrap.appendChild(b);
    }

    box.appendChild(wrap);
    return box;
  }

  private libRow(name: string, id: string, custom: boolean): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText = [
      'display:flex', 'align-items:center', 'gap:8px',
      'padding:7px 0', 'border-bottom:1px solid rgba(0,243,255,0.07)',
    ].join(';');

    const nm = document.createElement('div');
    nm.textContent = name;
    nm.style.cssText = [
      'flex:1;min-width:0',
      `color:${custom ? '#B44BFF' : '#BFEFF5'}`,
      'font:700 9px/1.3 ui-monospace,monospace',
    ].join(';');

    const load = document.createElement('button');
    load.textContent = 'ЗАГРУЗИТЬ';
    load.style.cssText = [
      'padding:6px 9px', 'border-radius:5px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.5)', 'color:#00F3FF',
      'font:700 8px/1 ui-monospace,monospace', 'cursor:pointer',
    ].join(';');
    load.addEventListener('click', (e) => {
      e.stopPropagation();
      const found = getTrackLibrary().find(id);
      if (found === null) return;
      this.track = cloneTrack(found);
      this.say(`загружено: ${found.name}`, true);
    });

    row.appendChild(nm);
    row.appendChild(load);
    return row;
  }
}
