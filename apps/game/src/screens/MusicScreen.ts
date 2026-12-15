import { DIFFICULTIES } from '@vb/sim';
import { getSharedAudio, getTrackLibrary, type TrackDef } from '@vb/audio';
import { btn, cardEl, sectionTitle, screenShell } from '../ui/kit';

/**
 * Выбор музыки игроком: пресеты и сборки, назначение на каждую
 * сложность, предпрослушивание. Тон подстраивается под сложность сам.
 */
export class MusicScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly onBack: () => void;
  private diff = 1;

  constructor(host: HTMLElement, onBack: () => void) {
    this.onBack = onBack;

    const shell = screenShell('МУЗЫКА', onBack);
    this.root = shell.root;
    this.body = shell.body;
    host.appendChild(this.root);
  }

  open(diff: number): void {
    this.diff = diff;
    this.root.style.display = 'flex';
    this.render();
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) this.render();
  }

  private render(): void {
    this.body.textContent = '';
    const lib = getTrackLibrary();
    const audio = getSharedAudio();
    const active = lib.resolveFor(this.diff);

    const top = cardEl('СЕЙЧАС ИГРАЕТ');
    const name = document.createElement('div');
    name.textContent = active.name;
    name.style.cssText =
      'color:#00F3FF;font:700 13px/1.3 ui-monospace,monospace;letter-spacing:0.08em';

    const meta = document.createElement('div');
    meta.textContent = `${active.bpm} BPM · ${active.custom ? 'СВОЯ СБОРКА' : 'ПРЕСЕТ'}`;
    meta.style.cssText =
      'margin-top:4px;color:rgba(191,239,245,0.45);font:9px/1.3 ui-monospace,monospace';

    top.appendChild(name);
    top.appendChild(meta);
    this.body.appendChild(top);

    this.body.appendChild(sectionTitle('СЛОЖНОСТЬ'));
    const chips = document.createElement('div');
    chips.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px';

    for (const d of DIFFICULTIES) {
      const on = d.id === this.diff;
      const b = document.createElement('button');
      b.textContent = d.name;
      b.style.cssText = [
        'flex:1 0 30%', 'padding:8px 3px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${on ? 'rgba(255,179,0,0.85)' : 'rgba(191,239,245,0.16)'}`,
        `color:${on ? '#FFB300' : 'rgba(191,239,245,0.55)'}`,
        'font:700 7px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.diff = d.id;
        lib.setActiveDifficulty(d.id);
        this.render();
      });
      chips.appendChild(b);
    }

    this.body.appendChild(chips);

    this.body.appendChild(sectionTitle('ПРЕСЕТЫ'));
    this.body.appendChild(this.trackList(lib.all().filter((t) => !t.custom), true));

    if (lib.customCount() > 0) {
      this.body.appendChild(sectionTitle('ВАШИ СБОРКИ'));
      this.body.appendChild(this.trackList(lib.all().filter((t) => t.custom), false));
    }

    const auto = btn('ВЕРНУТЬ ПРЕСЕТ ПО УМОЛЧАНИЮ', () => {
      lib.clearAssign(this.diff);
      audio?.applyLibraryTrack(true);
      this.render();
    }, { width: '100%' });
    auto.style.marginTop = '10px';
    this.body.appendChild(auto);

    const note = document.createElement('div');
    note.textContent =
      'Тон и стиль подстраиваются под сложность автоматически: темп, лад, расстройка и яркость.';
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.32);font:9px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }

  private trackList(list: TrackDef[], relabel: boolean): HTMLDivElement {
    const box = cardEl();
    const lib = getTrackLibrary();
    const audio = getSharedAudio();

    for (const t of list) {
      const assignedHere = lib.assignedId(this.diff) === t.id;

      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:8px',
        'padding:8px 0', 'border-bottom:1px solid rgba(0,243,255,0.07)',
      ].join(';');

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = relabel ? t.name : t.name;
      nm.style.cssText = [
        `color:${assignedHere ? '#00F3FF' : '#BFEFF5'}`,
        'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.05em',
      ].join(';');

      const sub = document.createElement('div');
      sub.textContent = `${t.bpm} BPM` + (assignedHere ? '  ·  ВЫБРАН' : '');
      sub.style.cssText =
        'margin-top:2px;color:rgba(191,239,245,0.4);font:8px/1.2 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(sub);

      const play = document.createElement('button');
      play.textContent = '▶';
      play.style.cssText = [
        'width:32px', 'height:30px', 'border-radius:6px', 'background:transparent',
        'border:1px solid rgba(0,255,156,0.55)', 'color:#00FF9C',
        'font:700 11px/1 ui-monospace,monospace', 'cursor:pointer',
      ].join(';');
      play.addEventListener('click', (e) => {
        e.stopPropagation();
        audio?.previewTrack(lib.resolveFor(this.diff));
        const own = lib.find(t.id);
        if (own !== null) audio?.previewTrack(own);
      });

      const pick = btn(assignedHere ? 'ВЫБРАН' : 'ВЫБРАТЬ', () => {
        lib.assign(this.diff, t.id);
        audio?.applyLibraryTrack(true);
        this.render();
      });
      pick.disabled = assignedHere;
      pick.style.padding = '6px 9px';
      pick.style.fontSize = '8px';
      pick.style.minWidth = '66px';

      row.appendChild(info);
      row.appendChild(play);
      row.appendChild(pick);
      box.appendChild(row);
    }

    return box;
  }
}
