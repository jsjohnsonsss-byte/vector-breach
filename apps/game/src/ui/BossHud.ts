import type { World } from '@vb/sim';
import { BOSS_FIGHT_TICKS, KIND_BOSS } from '@vb/sim';

export interface BossHudHandlers {
  onFinish: () => void;
}

const MAX_DAMAGE_ROWS = 1;

/**
 * Панель кланового боя: полоса и числа здоровья, таймер, нанесённый
 * урон и подсказка о способности. По окончании — кнопка завершения.
 */
export class BossHud {
  private readonly root: HTMLDivElement;
  private readonly nameEl: HTMLDivElement;
  private readonly hpText: HTMLDivElement;
  private readonly barFill: HTMLDivElement;
  private readonly timerEl: HTMLDivElement;
  private readonly dmgEl: HTMLDivElement;
  private readonly abilityEl: HTMLDivElement;
  private readonly finishBtn: HTMLButtonElement;
  private readonly handlers: BossHudHandlers;

  private acc = 0;
  private shownFinish = false;

  constructor(host: HTMLElement, handlers: BossHudHandlers) {
    this.handlers = handlers;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed',
      'left:50%',
      'transform:translateX(-50%)',
      'top:calc(8px + env(safe-area-inset-top))',
      'width:min(88vw,360px)',
      'display:none',
      'flex-direction:column',
      'gap:5px',
      'padding:9px 12px',
      'border-radius:10px',
      'border:1px solid rgba(255,0,85,0.45)',
      'background:rgba(10,0,4,0.82)',
      'color:#BFEFF5',
      'font:10px/1.3 ui-monospace,monospace',
      'pointer-events:none',
      'z-index:9994',
      'box-sizing:border-box',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;gap:8px';

    this.nameEl = document.createElement('div');
    this.nameEl.textContent = 'КЛАН-БОСС';
    this.nameEl.style.cssText = [
      'flex:1;min-width:0',
      'color:#FF0055;font:700 11px/1.2 ui-monospace,monospace;letter-spacing:0.12em',
      'overflow:hidden;text-overflow:ellipsis;white-space:nowrap',
    ].join(';');

    this.timerEl = document.createElement('div');
    this.timerEl.textContent = '0:45';
    this.timerEl.style.cssText =
      'color:rgba(191,239,245,0.6);font:700 10px/1 ui-monospace,monospace';

    head.appendChild(this.nameEl);
    head.appendChild(this.timerEl);

    this.hpText = document.createElement('div');
    this.hpText.textContent = '0 / 0';
    this.hpText.style.cssText =
      'color:rgba(191,239,245,0.5);font:9px/1.2 ui-monospace,monospace;letter-spacing:0.04em';

    const bar = document.createElement('div');
    bar.style.cssText =
      'height:5px;background:rgba(255,0,85,0.18);border-radius:3px;overflow:hidden';

    this.barFill = document.createElement('div');
    this.barFill.style.cssText = 'height:100%;width:100%;background:#FF0055;transition:width 90ms linear';
    bar.appendChild(this.barFill);

    this.dmgEl = document.createElement('div');
    this.dmgEl.textContent = 'УРОН 0';
    this.dmgEl.style.cssText =
      'color:rgba(255,179,0,0.75);font:8px/1.2 ui-monospace,monospace;letter-spacing:0.08em';

    this.abilityEl = document.createElement('div');
    this.abilityEl.textContent = '';
    this.abilityEl.style.cssText =
      'min-height:10px;color:rgba(191,239,245,0.4);font:8px/1.2 ui-monospace,monospace';

    this.finishBtn = document.createElement('button');
    this.finishBtn.textContent = 'ЗАВЕРШИТЬ БОЙ';
    this.finishBtn.style.cssText = [
      'display:none',
      'margin-top:4px',
      'padding:9px 12px',
      'border-radius:7px',
      'background:transparent',
      'border:1px solid rgba(0,243,255,0.75)',
      'color:#00F3FF',
      'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em',
      'cursor:pointer',
      'pointer-events:auto',
    ].join(';');
    this.finishBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onFinish();
    });

    this.root.appendChild(head);
    this.root.appendChild(this.hpText);
    this.root.appendChild(bar);
    this.root.appendChild(this.dmgEl);
    this.root.appendChild(this.abilityEl);
    this.root.appendChild(this.finishBtn);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.shownFinish = false;
      this.finishBtn.style.display = 'none';
      this.acc = 0;
    }
  }

  update(world: World, dtMs: number): void {
    this.acc += dtMs;
    if (this.acc < 100) return;
    this.acc = 0;

    const d = world.run;
    const st = world.store;

    let boss = -1;
    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 1 && st.kind[i] === KIND_BOSS) {
        boss = i;
        break;
      }
    }

    if (boss >= 0) {
      const hp = Math.max(0, st.hp[boss] >> 10);
      const max = Math.max(1, st.maxHp[boss] >> 10);
      const frac = hp / max;

      this.hpText.textContent = `${hp} / ${max}`;
      this.barFill.style.width = `${(frac * 100).toFixed(1)}%`;
    } else {
      this.hpText.textContent = '0 / 0';
      this.barFill.style.width = '0%';
    }

    const ticks = Math.max(0, d.bossFightTicks);
    const sec = Math.ceil(ticks / 120);
    const mm = Math.floor(sec / 60);
    const ss = sec % 60;
    this.timerEl.textContent = `${mm}:${ss < 10 ? '0' : ''}${ss}`;

    this.dmgEl.textContent = `УРОН ${d.bossFightDamage}`;

    this.abilityEl.textContent =
      d.bossFightAbility === 1
        ? 'КОЛЬЦО · уходи рывком'
        : d.bossFightAbility === 2
          ? 'ВЕЕР · парируй'
          : '';

    const over = d.bossFightOver || d.dead;

    if (over && !this.shownFinish) {
      this.shownFinish = true;
      this.finishBtn.style.display = 'block';
    }

    if (!over && this.shownFinish) {
      this.shownFinish = false;
      this.finishBtn.style.display = 'none';
    }

    void BOSS_FIGHT_TICKS;
    void MAX_DAMAGE_ROWS;
  }
}
