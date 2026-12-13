import { PALETTES, TITLES } from '../meta/cosmetics';
import type { SaveStore } from '../save/SaveStore';
import { t } from '../ui/i18n';

export interface CosmeticsActions {
  onBack: () => void;
  onPaletteChanged: (hex: number) => void;
}

/** Косметика: титулы и палитры фигуры. */
export class CosmeticsScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly save: SaveStore;
  private readonly actions: CosmeticsActions;

  constructor(host: HTMLElement, save: SaveStore, actions: CosmeticsActions) {
    this.save = save;
    this.actions = actions;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(5,5,8,0.97)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:12px',
      'padding:calc(12px + env(safe-area-inset-top)) 16px 12px',
      'border-bottom:1px solid rgba(0,243,255,0.18)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = t('back');
    back.style.cssText = [
      'padding:8px 14px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      actions.onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = t('cosmetics');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:14px 16px calc(24px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    if (visible) this.render();
    this.root.style.display = visible ? 'flex' : 'none';
  }

  private render(): void {
    const d = this.save.data;
    this.body.textContent = '';

    this.section(t('titles'));
    for (const title of TITLES) {
      const open = title.unlocked(d);
      const active = d.meta.title === title.id;
      this.item(
        title.name,
        open ? (active ? 'ВЫБРАН' : 'ВЫБРАТЬ') : title.hint,
        open,
        active,
        0xffb300,
        () => {
          this.save.data.meta.title = title.id;
          this.save.commit();
          this.render();
        },
      );
    }

    this.section(t('palettes'));
    for (const pal of PALETTES) {
      const open = pal.unlocked(d);
      const active = d.meta.palette === pal.id;
      this.item(
        pal.name,
        open ? (active ? 'ВЫБРАН' : 'ВЫБРАТЬ') : pal.hint,
        open,
        active,
        pal.hex,
        () => {
          this.save.data.meta.palette = pal.id;
          this.save.commit();
          this.actions.onPaletteChanged(pal.hex);
          this.render();
        },
      );
    }
  }

  private section(title: string): void {
    const el = document.createElement('div');
    el.textContent = title;
    el.style.cssText = [
      'margin:14px 0 8px', 'color:rgba(0,243,255,0.75)',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.2em',
    ].join(';');
    this.body.appendChild(el);
  }

  private item(
    label: string,
    hint: string,
    open: boolean,
    active: boolean,
    color: number,
    onPick: () => void,
  ): void {
    const hex = `#${color.toString(16).padStart(6, '0')}`;

    const row = document.createElement('div');
    row.style.cssText = [
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:10px', 'margin-bottom:6px', 'border-radius:7px',
      `border:1px solid ${active ? hex : 'rgba(191,239,245,0.12)'}`,
      'background:rgba(0,0,0,0.35)',
    ].join(';');

    const dot = document.createElement('div');
    dot.style.cssText = [
      'width:16px', 'height:16px', 'border-radius:50%',
      `background:${hex}`,
      `box-shadow:0 0 10px ${hex}`,
      open ? '' : 'opacity:0.25',
    ].join(';');

    const text = document.createElement('div');
    text.style.cssText = 'flex:1';

    const name = document.createElement('div');
    name.textContent = label;
    name.style.cssText = `color:${open ? hex : 'rgba(191,239,245,0.4)'};font:700 11px/1.2 ui-monospace,monospace;letter-spacing:0.1em`;

    const sub = document.createElement('div');
    sub.textContent = hint;
    sub.style.cssText =
      'margin-top:3px;color:rgba(191,239,245,0.4);font:9px/1 ui-monospace,monospace';

    text.appendChild(name);
    text.appendChild(sub);

    const action = document.createElement('div');
    action.textContent = open ? (active ? '✓' : '›') : '🔒';
    action.style.cssText = `color:${open ? hex : 'rgba(191,239,245,0.3)'};font:700 12px/1 ui-monospace,monospace`;

    row.appendChild(dot);
    row.appendChild(text);
    row.appendChild(action);

    if (open && !active) {
      row.style.cursor = 'pointer';
      row.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        onPick();
      });
    }

    this.body.appendChild(row);
  }
}
