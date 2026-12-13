import { ATTRIBUTES, BOOSTS, type BoostBranch } from '@vb/sim';
import type { TreeStore } from '../progression/TreeStore';
import { t } from '../ui/i18n';

type Tab = 'core' | 'contour';

const BRANCH_COLORS: Record<BoostBranch, string> = {
  kinetic: '#00F3FF',
  precision: '#FFB300',
  resonance: '#B44BFF',
};

const BRANCH_NAMES: Record<BoostBranch, string> = {
  kinetic: 'КИНЕТИКА',
  precision: 'ТОЧНОСТЬ',
  resonance: 'РЕЗОНАНС',
};

/** Два дерева: ЯДРО (характеристики) и КОНТУР (активные узлы). */
export class TreeScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly bitsEl: HTMLDivElement;
  private readonly tree: TreeStore;
  private readonly onBitsSpent: () => void;
  private tab: Tab = 'core';

  constructor(host: HTMLElement, tree: TreeStore, onBack: () => void, onBitsSpent: () => void) {
    this.tree = tree;
    this.onBitsSpent = onBitsSpent;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.98)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:calc(12px + env(safe-area-inset-top)) 14px 10px',
      'border-bottom:1px solid rgba(0,243,255,0.18)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = t('back');
    back.style.cssText = [
      'padding:8px 12px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = 'РАЗВИТИЕ';
    caption.style.cssText = 'font:700 12px/1 ui-monospace,monospace;letter-spacing:0.2em';

    this.bitsEl = document.createElement('div');
    this.bitsEl.style.cssText =
      'margin-left:auto;color:#00FF9C;font:700 11px/1 ui-monospace,monospace';

    head.appendChild(back);
    head.appendChild(caption);
    head.appendChild(this.bitsEl);

    const tabs = document.createElement('div');
    tabs.style.cssText = 'display:flex;gap:6px;padding:8px 14px;border-bottom:1px solid rgba(0,243,255,0.1)';

    const mk = (id: Tab, label: string): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = label;
      b.dataset.tab = id;
      b.style.cssText = [
        'flex:1', 'padding:9px 6px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent', 'border:1px solid rgba(0,243,255,0.22)',
        'color:rgba(191,239,245,0.6)',
        'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
      ].join(';');
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.tab = id;
        this.render();
      });
      return b;
    };

    tabs.appendChild(mk('core', 'ЯДРО'));
    tabs.appendChild(mk('contour', 'КОНТУР'));

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:12px 14px calc(20px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(tabs);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) this.render();
  }

  private render(): void {
    this.body.textContent = '';
    this.bitsEl.textContent = `${t('bits')} ${this.tree.attrLevel(0) >= 0 ? '' : ''}${
      // значение Бит передаётся колбэком через onBitsSpent, здесь читаем из состояния
      ''
    }`;

    const buttons = this.root.querySelectorAll<HTMLButtonElement>('button[data-tab]');
    buttons.forEach((b) => {
      const active = b.dataset.tab === this.tab;
      b.style.borderColor = active ? 'rgba(0,243,255,0.85)' : 'rgba(0,243,255,0.22)';
      b.style.color = active ? '#00F3FF' : 'rgba(191,239,245,0.6)';
    });

    if (this.tab === 'core') this.renderCore();
    else this.renderContour();
  }

  private renderCore(): void {
    const hint = document.createElement('div');
    hint.textContent =
      'Каждый уровень даёт десятые доли процента. Потолок задаёт администрация.';
    hint.style.cssText =
      'margin-bottom:10px;color:rgba(191,239,245,0.4);font:9px/1.5 ui-monospace,monospace';
    this.body.appendChild(hint);

    for (let i = 0; i < ATTRIBUTES.length; i++) {
      const def = ATTRIBUTES[i];
      const lvl = this.tree.attrLevel(i);
      const max = this.tree.state.attrMax;
      const cost = this.tree.attrCost(i);
      const can = this.tree.canBuyAttr(i);

      const box = document.createElement('div');
      box.style.cssText = [
        'padding:11px', 'margin-bottom:8px', 'border-radius:8px',
        'border:1px solid rgba(0,243,255,0.18)', 'background:rgba(0,0,0,0.35)',
      ].join(';');

      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;gap:8px';

      const nm = document.createElement('div');
      nm.textContent = def.name;
      nm.style.cssText = 'color:#00F3FF;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.1em';

      const val = document.createElement('div');
      val.textContent = `${lvl} / ${max}`;
      val.style.cssText = 'color:rgba(191,239,245,0.5);font:10px/1 ui-monospace,monospace';

      top.appendChild(nm);
      top.appendChild(val);

      const bar = document.createElement('div');
      bar.style.cssText =
        'margin-top:8px;height:3px;background:rgba(191,239,245,0.14);border-radius:2px;overflow:hidden';
      const fill = document.createElement('div');
      fill.style.cssText = `height:100%;width:${((lvl / Math.max(1, max)) * 100).toFixed(1)}%;background:#00F3FF`;
      bar.appendChild(fill);

      const foot = document.createElement('div');
      foot.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-top:9px;gap:8px';

      const bonus = document.createElement('div');
      bonus.textContent = `+${((def.perLevel * lvl) / 1024).toFixed(2)}% к ${def.keys.length} параметрам`;
      bonus.style.cssText = 'color:rgba(191,239,245,0.4);font:9px/1.3 ui-monospace,monospace';

      const btn = document.createElement('button');
      btn.textContent = `${cost} БИТ`;
      btn.disabled = !can;
      btn.style.cssText = [
        'padding:7px 11px', 'border-radius:6px', 'background:transparent',
        `border:1px solid ${can ? 'rgba(0,243,255,0.75)' : 'rgba(191,239,245,0.18)'}`,
        `color:${can ? '#00F3FF' : 'rgba(191,239,245,0.3)'}`,
        'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
      ].join(';');
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        if (this.tree.buyAttr(i)) {
          this.onBitsSpent();
          this.render();
        }
      });

      foot.appendChild(bonus);
      foot.appendChild(btn);

      box.appendChild(top);
      box.appendChild(bar);
      box.appendChild(foot);
      this.body.appendChild(box);
    }
  }

  private renderContour(): void {
    const branches: BoostBranch[] = ['kinetic', 'precision', 'resonance'];

    for (const branch of branches) {
      const head = document.createElement('div');
      head.textContent = BRANCH_NAMES[branch];
      head.style.cssText = [
        'margin:14px 0 7px', `color:${BRANCH_COLORS[branch]}`,
        'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
      ].join(';');
      this.body.appendChild(head);

      for (const def of BOOSTS) {
        if (def.branch !== branch) continue;

        const lvl = this.tree.boostLevel(def.id);
        const can = this.tree.canBuyBoost(def.id);
        const locked = lvl === 0 && def.levelReq > 0 && !can;

        const row = document.createElement('div');
        row.style.cssText = [
          'display:flex', 'align-items:center', 'gap:9px',
          'padding:9px 10px', 'margin-bottom:5px', 'border-radius:7px',
          `border:1px solid ${lvl > 0 ? BRANCH_COLORS[branch] + '88' : 'rgba(191,239,245,0.1)'}`,
          'background:rgba(0,0,0,0.3)',
        ].join(';');

        const info = document.createElement('div');
        info.style.cssText = 'flex:1;min-width:0';

        const nm = document.createElement('div');
        nm.textContent = def.name;
        nm.style.cssText = `color:${lvl > 0 ? BRANCH_COLORS[branch] : 'rgba(191,239,245,0.55)'};font:700 10px/1.3 ui-monospace,monospace`;

        const sub = document.createElement('div');
        sub.textContent = locked && !can
          ? `нужен ${def.levelReq}-й уровень · тир ${def.tier}`
          : `+${((def.perLevel * Math.max(1, lvl)) / 1024).toFixed(2)}% · ур. ${def.levelReq} · тир ${def.tier}`;
        sub.style.cssText = 'margin-top:3px;color:rgba(191,239,245,0.35);font:9px/1 ui-monospace,monospace';

        info.appendChild(nm);
        info.appendChild(sub);

        const dots = document.createElement('div');
        dots.textContent = '◆'.repeat(lvl) + '◇'.repeat(Math.max(0, this.tree.state.boostMax - lvl));
        dots.style.cssText = `color:${BRANCH_COLORS[branch]};font:9px/1 ui-monospace,monospace`;

        const btn = document.createElement('button');
        btn.textContent = lvl >= this.tree.state.boostMax ? 'МАКС' : `${this.tree.boostCost(def.id)}`;
        btn.disabled = !can;
        btn.style.cssText = [
          'min-width:52px', 'padding:7px 8px', 'border-radius:6px', 'background:transparent',
          `border:1px solid ${can ? BRANCH_COLORS[branch] : 'rgba(191,239,245,0.15)'}`,
          `color:${can ? BRANCH_COLORS[branch] : 'rgba(191,239,245,0.28)'}`,
          'font:700 9px/1 ui-monospace,monospace', 'cursor:pointer',
        ].join(';');
        btn.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          if (this.tree.buyBoost(def.id)) {
            this.onBitsSpent();
            this.render();
          }
        });

        row.appendChild(info);
        row.appendChild(dots);
        row.appendChild(btn);
        this.body.appendChild(row);
      }
    }
  }
}
