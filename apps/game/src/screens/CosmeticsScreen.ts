import type { SaveStore } from '../save/SaveStore';
import { PALETTES, TITLES, paletteById } from '../meta/cosmetics';
import {
  AURAS,
  CORES,
  LOOKS_TOTAL,
  SIGILS,
  getLooks,
  resetLooks,
  setLooks,
} from '../meta/looks';
import { HeroPreview } from '../ui/HeroPreview';
import { btn, cardEl, sectionTitle, sliderRow, screenShell } from '../ui/kit';

export interface CosmeticsActions {
  onBack: () => void;
  onPaletteChanged: (hex: number) => void;
}

/**
 * Косметика с живым предпросмотром: герой вверху обновляется на любое
 * изменение. Палитра, сигил, ореол и ядро — 30 элементов по уровню.
 */
export class CosmeticsScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly save: SaveStore;
  private readonly actions: CosmeticsActions;
  private preview: HeroPreview | null = null;
  private previewHost: HTMLDivElement | null = null;

  constructor(host: HTMLElement, save: SaveStore, actions: CosmeticsActions) {
    this.save = save;
    this.actions = actions;

    const shell = screenShell('КОСМЕТИКА', actions.onBack);
    this.root = shell.root;
    this.body = shell.body;
    host.appendChild(this.root);

    // Предпросмотр вне прокрутки: всегда виден.
    this.previewHost = document.createElement('div');
    this.previewHost.style.cssText = [
      'position:relative',
      'flex-shrink:0',
      'padding:6px 12px 2px',
      'border-bottom:1px solid rgba(0,243,255,0.1)',
      'overflow:hidden',
    ].join(';');

    const glow = document.createElement('div');
    glow.style.cssText = [
      'position:absolute', 'inset:0 22%',
      'background:radial-gradient(circle at 50% 55%, rgba(0,243,255,0.14), rgba(0,243,255,0) 70%)',
      'pointer-events:none',
    ].join(';');

    this.previewHost.appendChild(glow);
    this.preview = new HeroPreview(this.previewHost, 132);

    this.root.insertBefore(this.previewHost, this.body);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    this.preview?.setVisible(visible);

    if (visible) {
      const hex = paletteById(this.save.data.meta.palette).hex;
      this.preview?.setPalette(hex);
      this.render();
    }
  }

  /** Перерисовать только героя — без полной перестройки экрана. */
  private touchPreview(): void {
    this.preview?.setPalette(paletteById(this.save.data.meta.palette).hex);
  }

  private render(): void {
    this.body.textContent = '';
    const level = this.save.data.progress.level;
    const d = this.save.data;

    const counter = document.createElement('div');
    counter.textContent = `ЭЛЕМЕНТОВ ОБЛИКА: ${LOOKS_TOTAL} · УРОВЕНЬ ${level}`;
    counter.style.cssText =
      'margin-bottom:10px;color:rgba(0,243,255,0.55);font:9px/1.4 ui-monospace,monospace;letter-spacing:0.1em';
    this.body.appendChild(counter);

    this.body.appendChild(sectionTitle('ТИТУЛ'));
    const titleCard = cardEl();
    for (const t of TITLES) {
      const unlocked = t.unlocked(d);
      const active = d.meta.title === t.id;

      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = t.name;
      nm.style.cssText = [
        `color:${active ? '#FFB300' : unlocked ? '#BFEFF5' : 'rgba(191,239,245,0.3)'}`,
        'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.06em',
      ].join(';');

      const hint = document.createElement('div');
      hint.textContent = t.hint;
      hint.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.35);font:8px/1.3 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(hint);

      const pick = btn(active ? 'ВЫБРАН' : unlocked ? 'ВЫБРАТЬ' : 'ЗАКРЫТ', () => {
        if (!unlocked) return;
        d.meta.title = t.id;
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

    this.body.appendChild(sectionTitle('ПАЛИТРА · видно сразу'));
    const palCard = cardEl();
    for (const p of PALETTES) {
      const unlocked = p.unlocked(d);
      const active = d.meta.palette === p.id;
      const hexCss = `#${p.hex.toString(16).padStart(6, '0')}`;

      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;gap:9px;padding:8px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

      const swatch = document.createElement('div');
      swatch.style.cssText = [
        'width:16px', 'height:16px', 'border-radius:4px',
        `background:${hexCss}`,
        `box-shadow:0 0 10px ${hexCss}`,
        active ? 'outline:1px solid #fff' : '',
      ].join(';');

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = p.name;
      nm.style.cssText = [
        `color:${active ? '#00F3FF' : unlocked ? '#BFEFF5' : 'rgba(191,239,245,0.3)'}`,
        'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.06em',
      ].join(';');

      const hint = document.createElement('div');
      hint.textContent = p.hint;
      hint.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.35);font:8px/1.3 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(hint);

      const pick = btn(active ? 'ВЫБРАН' : unlocked ? 'ВЫБРАТЬ' : 'ЗАКРЫТ', () => {
        if (!unlocked) return;
        d.meta.palette = p.id;
        this.save.commit();
        this.actions.onPaletteChanged(p.hex);
        this.preview?.setPalette(p.hex);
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

    const looks = getLooks();

    this.body.appendChild(sectionTitle(`СИГИЛ · ${SIGILS.length}`));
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

    this.body.appendChild(sectionTitle(`ОРЕОЛ · ${AURAS.length}`));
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

    this.body.appendChild(sectionTitle(`ЯДРО · ${CORES.length}`));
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

    this.body.appendChild(sectionTitle('НАСТРОЙКА'));
    const tune = cardEl();
    tune.appendChild(
      sliderRow('Оттенок', 0, 360, 5, looks.hue, (v) => `${v}°`, (v) => {
        setLooks({ ...getLooks(), hue: v });
        this.render();
      }),
    );
    tune.appendChild(
      sliderRow('Яркость', 0, 100, 5, looks.alpha, (v) => `${v}%`, (v) => {
        setLooks({ ...getLooks(), alpha: v });
        this.render();
      }),
    );
    this.body.appendChild(tune);

    const reset = btn('СБРОСИТЬ ОБЛИК', () => {
      resetLooks();
      this.touchPreview();
      this.render();
    }, { danger: true, width: '100%' });
    reset.style.marginTop = '10px';
    this.body.appendChild(reset);

    const note = document.createElement('div');
    note.textContent = `палитра: ${paletteById(d.meta.palette).name} · элементы открываются по уровню аккаунта`;
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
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
    nm.style.cssText = [
      'flex:1;min-width:0',
      `color:${active ? '#00F3FF' : unlocked ? '#BFEFF5' : 'rgba(191,239,245,0.3)'}`,
      'font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.05em',
    ].join(';');

    const tag = document.createElement('div');
    tag.textContent = active ? 'ВЫБРАН' : unlocked ? `УР. ${levelReq}` : `НУЖЕН УР. ${levelReq}`;
    tag.style.cssText = [
      `color:${active ? '#00FF9C' : unlocked ? 'rgba(191,239,245,0.4)' : 'rgba(255,0,85,0.55)'}`,
      'font:8px/1 ui-monospace,monospace;letter-spacing:0.06em',
    ].join(';');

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
}
