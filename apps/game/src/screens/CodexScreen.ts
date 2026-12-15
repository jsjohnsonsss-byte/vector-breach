import { buildCodex, type CodexEntry } from '@vb/sim';
import type { CodexStore } from '../codex/CodexStore';
import { btn, sectionTitle, screenShell } from '../ui/kit';

export interface CodexActions {
  onBack: () => void;
  onReward: (bits: number) => void;
}

/**
 * Кодекс образцов: закрытые карточки показаны силуэтом. Открытые несут
 * лор, слабость и награду, которую можно забрать один раз.
 */
export class CodexScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly store: CodexStore;
  private readonly actions: CodexActions;

  constructor(host: HTMLElement, store: CodexStore, actions: CodexActions) {
    this.store = store;
    this.actions = actions;

    const shell = screenShell('КОДЕКС РЕШЁТКИ', actions.onBack);
    this.root = shell.root;
    this.body = shell.body;
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) this.render();
  }

  private render(): void {
    this.body.textContent = '';
    const all = buildCodex();
    const found = all.filter((e) => this.store.has(e.id));

    const head = document.createElement('div');
    head.textContent = `ОТКРЫТО ${found.length} / ${all.length}   ·   РЕШЁТКА ПОМНИТ ${found.length} КОНТУРОВ`;
    head.style.cssText = [
      'margin-bottom:12px', 'padding:9px 11px', 'border-radius:9px',
      'border:1px solid rgba(180,75,255,0.28)',
      'background:rgba(18,6,30,0.5)',
      'color:rgba(180,75,255,0.85)',
      'font:700 9px/1.4 ui-monospace,monospace', 'letter-spacing:0.08em',
    ].join(';');
    this.body.appendChild(head);

    const locked = all.filter((e) => !this.store.has(e.id));

    this.body.appendChild(sectionTitle('ВСТРЕЧЕНЫ'));
    if (found.length === 0) {
      this.body.appendChild(this.empty('пока никого — выйди на арену'));
    } else {
      for (const e of found) this.body.appendChild(this.card(e, true));
    }

    if (locked.length > 0) {
      this.body.appendChild(sectionTitle('НЕ ВСТРЕЧЕНЫ'));
      for (const e of locked) this.body.appendChild(this.card(e, false));
    }
  }

  private empty(text: string): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText =
      'color:rgba(191,239,245,0.3);font:10px/1.5 ui-monospace,monospace;margin-bottom:10px';
    return el;
  }

  private card(e: CodexEntry, unlocked: boolean): HTMLDivElement {
    const card = document.createElement('div');
    card.style.cssText = [
      'padding:11px 12px', 'margin-bottom:7px', 'border-radius:9px',
      `border:1px solid ${unlocked ? 'rgba(180,75,255,0.45)' : 'rgba(191,239,245,0.1)'}`,
      `background:${unlocked ? 'rgba(18,8,28,0.6)' : 'rgba(0,0,0,0.35)'}`,
      unlocked ? 'box-shadow:0 0 18px rgba(180,75,255,0.1)' : '',
    ].join(';');

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:center;gap:8px';

    const name = document.createElement('div');
    name.textContent = unlocked ? e.name : '░░░ ░░░';
    name.style.cssText = [
      'flex:1;min-width:0',
      `color:${unlocked ? '#B44BFF' : 'rgba(191,239,245,0.25)'}`,
      'font:700 11px/1.3 ui-monospace,monospace;letter-spacing:0.08em',
    ].join(';');

    const badge = document.createElement('div');
    badge.textContent = unlocked ? `+${e.reward} БИТ` : 'ЗАКРЫТО';
    badge.style.cssText = [
      `color:${unlocked ? 'rgba(255,179,0,0.8)' : 'rgba(191,239,245,0.22)'}`,
      'font:700 8px/1 ui-monospace,monospace;letter-spacing:0.08em',
    ].join(';');

    top.appendChild(name);
    top.appendChild(badge);
    card.appendChild(top);

    if (!unlocked) {
      const hint = document.createElement('div');
      hint.textContent = 'встретишь на арене — узнаешь';
      hint.style.cssText =
        'margin-top:6px;color:rgba(191,239,245,0.22);font:8px/1.4 ui-monospace,monospace';
      card.appendChild(hint);
      return card;
    }

    const lore = document.createElement('div');
    lore.textContent = e.lore;
    lore.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.55);font:9px/1.5 ui-monospace,monospace';

    const threat = document.createElement('div');
    threat.textContent = `УГРОЗА · ${e.threat}`;
    threat.style.cssText =
      'margin-top:7px;color:rgba(255,0,85,0.75);font:8px/1.4 ui-monospace,monospace;letter-spacing:0.04em';

    const tip = document.createElement('div');
    tip.textContent = `СЛАБОСТЬ · ${e.tip}`;
    tip.style.cssText =
      'margin-top:4px;color:rgba(0,243,255,0.8);font:8px/1.4 ui-monospace,monospace;letter-spacing:0.04em';

    card.appendChild(lore);
    card.appendChild(threat);
    card.appendChild(tip);

    const claimed = this.store.claimed(e.id);

    const take = btn(claimed ? 'НАГРАДА ПОЛУЧЕНА' : `ЗАБРАТЬ ${e.reward} БИТ`, () => {
      const bits = this.store.claim(e.id, e.reward);
      if (bits > 0) this.actions.onReward(bits);
      this.render();
    });
    take.disabled = claimed;
    take.style.marginTop = '9px';
    take.style.width = '100%';
    take.style.padding = '8px';
    take.style.fontSize = '9px';
    card.appendChild(take);

    return card;
  }
}
