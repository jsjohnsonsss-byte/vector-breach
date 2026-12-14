import type { SaveStore } from '../save/SaveStore';
import { PALETTES, TITLES, paletteById } from '../meta/cosmetics';
import {
  AURAS,
  CORES,
  LOOKS_TOTAL,
  SIGILS,
  canUse,
  getLooks,
  resetLooks,
  setLooks,
} from '../meta/looks';
import { btn, cardEl, sectionTitle, sliderRow, screenShell } from '../ui/kit';

export interface CosmeticsActions {
  onBack: () => void;
  onPaletteChanged: (hex: number) => void;
}

/**
 * Косметика: титул, палитра, а также 30 элементов облика героя.
 * Каждый элемент открывается по уровню аккаунта — кастомизация
 * работает как демонстрация прогресса, а не как бесплатный выбор.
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
    const level = this.save.data.progress.level;

    const counter = document.createElement('div');
    counter.textContent = `ЭЛЕМЕНТОВ ОБЛИКА: ${LOOKS_TOTAL} · ОТКРЫТО ПО УРОВНЮ ${level}`;
    counter.style.cssText =
      'margin-bottom:12px;color:rgba(0,243,255,0.55);font:9px/1.4 ui-monospace,monospace;letter-spacing:0.1em';
    this.body.appendChild(counter);

    this.body.appendChild(sectionTitle('ТИТУЛ'));
    this.body.appendChild(this.titlesBlock());

    this.body.appendChild(sectionTitle('ПАЛИТРА ФИГУРЫ'));
    this.body.appendChild(this.palettesBlock());

    const looks = getLooks();

    this.body.appendChild(sectionTitle('СИГИЛ · 10'));
    const sigCard = cardEl();
    for (const s of SIGILS) {
      sigCard.appendChild(
        this.optionRow(s.name, s.level, looks.sigil === s.id, () => {
          setLooks({ ...getLooks(), sigil: s.id });
          this.render();
        }),
      );
    }
    this.body.appendChild(sigCard);

    this.body.appendChild(sectionTitle('ОРЕОЛ · 10'));
    const auraCard = cardEl();
    for (const a of AURAS) {
      auraCard.appendChild(
        this.optionRow(a.name, a.level, looks.aura === a.id, () => {
          setLooks({ ...getLooks(), aura: a.id });
          this.render();
        }),
      );
    }
    this.body.appendChild(auraCard);

    this.body.appendChild(sectionTitle('ЯДРО · 10'));
    const coreCard = cardEl();
    for (const c of CORES) {
      coreCard.appendChild(
        this.optionRow(c.name, c.level, looks.core === c.id, () => {
          setLooks({ ...getLooks(), core: c.id });
          this.render();
        }),
      );
    }
    this.body.appendChild(coreCard);

    const tune = cardEl('НАСТРОЙКА');
    tune.appendChild(
      sliderRow('Оттенок', 0, 360, 5, looks.hue, (v) => `${v}°`, (v) => {
        setLooks({ ...getLooks(), hue: v });
      }),
    );
    tune.appendChild(
      sliderRow('Яркость', 0, 100, 5, looks.alpha, (v) => `${v}%`, (v) => {
        setLooks({ ...getLooks(), alpha: v });
      }),
    );
    this.body.appendChild(tune);

    const reset = btn('СБРОСИТЬ ОБЛИК', () => {
      resetLooks();
      this.render();
    }, { danger: true, width: '100%' });
    reset.style.marginTop = '10px';
    this.body.appendChild(reset);

    void canUse;
  }

  private optionRow(
    name: string,
    levelReq: number,
    active: boolean,
    onPick: () => void,
  ): HTMLDivElement {
    const level = this.save.data.progress.level;
    const unlocked = level >= levelReq;

    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const nm = document.createElement('div');
    nm.textContent = name;
    nm.style.cssText =
      `flex:1;color:${active ? '#00F3FF' : unlocked ? '#BFEFF5' : 'rgba(191,239,245,0.3)'};` +
      'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.06em';

    const tag = document.createElement('div');
    tag.textContent = active ? 'ВЫБРАН' : unlocked ? `УР. ${levelReq}` : `НУЖЕН УР. ${levelReq}`;
    tag.style.cssText =
      `color:${active ? '#00FF9C' : unlocked ? 'rgba(191,239,245,0.4)' : 'rgba(255,0,85,0.55)'};` +
      'font:8px/1 ui-monospace,monospace;letter-spacing:0.06em';

    const pick = btn('ВЫБРАТЬ', onPick);
    pick.disabled = !unlocked || active;
    pick.style.padding = '6px 9px';
    pick.style.fontSize = '8px';
    pick.style.minWidth = '64px';

    row.appendChild(nm);
    row.appendChild(tag);
    row.appendChild(pick);
    return row;
  }

  private titlesBlock(): HTMLDivElement {
    const d = this.save.data;
    const box = cardEl();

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
      box.appendChild(row);
    }

    return box;
  }

  private palettesBlock(): HTMLDivElement {
    const d = this.save.data;
    const box = cardEl();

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
      box.appendChild(row);
    }

    const note = document.createElement('div');
    note.textContent = `активная палитра: ${paletteById(d.meta.palette).name}`;
    note.style.cssText =
      'margin-top:8px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    box.appendChild(note);

    return box;
  }
}
