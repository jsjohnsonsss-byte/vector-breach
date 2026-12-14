import type { SaveStore } from '../save/SaveStore';
import { PALETTES, TITLES, paletteById } from '../meta/cosmetics';
import { SIGIL_NAMES, getLooks, resetLooks, setLooks } from '../meta/looks';
import { btn, cardEl, sectionTitle, sliderRow, screenShell } from '../ui/kit';

export interface CosmeticsActions {
  onBack: () => void;
  onPaletteChanged: (hex: number) => void;
}

/**
 * Косметика: титул, палитра фигуры и сигил героя. Палитра влияет только
 * на цвет игрока, сигил — только на контур вокруг него.
 */
export class CosmeticsScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly save: SaveStore;
  private readonly actions: CosmeticsActions;

  constructor(host: HTMLElement, save: SaveStore, actions: CosmeticsActions) {
    this.save = save;
    this.actions = actions;

    const shell = screenShell('КОСМЕТИКА', actions.onBack);
    this.root = shell.root;
    this.body = shell.body;
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    if (visible) this.render();
    this.root.style.display = visible ? 'flex' : 'none';
  }

  private render(): void {
    this.body.textContent = '';
    const d = this.save.data;

    // — Титул —
    this.body.appendChild(sectionTitle('ТИТУЛ'));
    const titleCard = cardEl();

    for (const t of TITLES) {
      const unlocked = t.unlocked(this.save.data);
      const active = d.meta.title === t.id;

      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = t.name;
      nm.style.cssText =
        `color:${active ? '#FFB300' : unlocked ? '#BFEFF5' : 'rgba(191,239,245,0.32)'};` +
        'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.08em';

      const hint = document.createElement('div');
      hint.textContent = t.hint;
      hint.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.35);font:8px/1.3 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(hint);

      const pick = btn(active ? 'ВЫБРАН' : unlocked ? 'ВЫБРАТЬ' : 'ЗАКРЫТ', () => {
        if (!unlocked) return;
        this.save.data.meta.title = t.id;
        this.save.commit();
        this.render();
      }, { accent: 'rgba(255,179,0,0.8)' });
      pick.disabled = !unlocked || active;
      pick.style.padding = '7px 10px';
      pick.style.fontSize = '9px';

      row.appendChild(info);
      row.appendChild(pick);
      titleCard.appendChild(row);
    }

    this.body.appendChild(titleCard);

    // — Палитра —
    this.body.appendChild(sectionTitle('ПАЛИТРА ФИГУРЫ'));
    const palCard = cardEl();

    for (const p of PALETTES) {
      const unlocked = p.unlocked(this.save.data);
      const active = d.meta.palette === p.id;

      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

      const swatch = document.createElement('div');
      swatch.style.cssText = [
        'width:14px', 'height:14px', 'border-radius:3px',
        `background:#${p.hex.toString(16).padStart(6, '0')}`,
        `box-shadow:0 0 8px #${p.hex.toString(16).padStart(6, '0')}`,
      ].join(';');

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = p.name;
      nm.style.cssText =
        `color:${active ? '#00F3FF' : unlocked ? '#BFEFF5' : 'rgba(191,239,245,0.32)'};` +
        'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.08em';

      const hint = document.createElement('div');
      hint.textContent = p.hint;
      hint.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.35);font:8px/1.3 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(hint);

      const pick = btn(active ? 'ВЫБРАН' : unlocked ? 'ВЫБРАТЬ' : 'ЗАКРЫТ', () => {
        if (!unlocked) return;
        this.save.data.meta.palette = p.id;
        this.save.commit();
        this.actions.onPaletteChanged(p.hex);
        this.render();
      });
      pick.disabled = !unlocked || active;
      pick.style.padding = '7px 10px';
      pick.style.fontSize = '9px';

      row.appendChild(swatch);
      row.appendChild(info);
      row.appendChild(pick);
      palCard.appendChild(row);
    }

    this.body.appendChild(palCard);

    // — Сигил —
    this.body.appendChild(sectionTitle('СИГИЛ ГЕРОЯ'));
    const looks = getLooks();
    const sigCard = cardEl();

    for (let s = 0; s < SIGIL_NAMES.length; s++) {
      const active = looks.sigil === s;
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:9px;padding:8px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

      const nm = document.createElement('div');
      nm.textContent = SIGIL_NAMES[s];
      nm.style.cssText =
        `color:${active ? '#00F3FF' : 'rgba(191,239,245,0.6)'};` +
        'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.08em';

      const pick = btn(active ? 'ВЫБРАН' : 'ВЫБРАТЬ', () => {
        setLooks({ ...getLooks(), sigil: s });
        this.render();
      });
      pick.disabled = active;
      pick.style.padding = '7px 10px';
      pick.style.fontSize = '9px';

      row.appendChild(nm);
      row.appendChild(pick);
      sigCard.appendChild(row);
    }

    sigCard.appendChild(
      sliderRow('Оттенок сигила', 0, 360, 5, looks.hue, (v) => `${v}°`, (v) => {
        setLooks({ ...getLooks(), hue: v });
        this.render();
      }),
    );

    sigCard.appendChild(
      sliderRow('Яркость сигила', 0, 100, 5, looks.alpha, (v) => `${v}%`, (v) => {
        setLooks({ ...getLooks(), alpha: v });
      }),
    );

    this.body.appendChild(sigCard);

    const reset = btn('СБРОСИТЬ ВНЕШНИЙ ВИД', () => {
      resetLooks();
      this.render();
    }, { danger: true, width: '100%' });
    reset.style.marginTop = '12px';
    this.body.appendChild(reset);

    const note = document.createElement('div');
    note.textContent = `активная палитра: ${paletteById(this.save.data.meta.palette).name}`;
    note.style.cssText =
      'margin-top:12px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }
}
