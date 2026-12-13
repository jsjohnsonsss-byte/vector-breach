import type { World } from '@vb/sim';
import { CLAN_BOSS_HP } from '@vb/sim';

export interface BossHudHandlers {
  onFinish: () => void;
}

/** Полоса босса, таймер и накопленный урон во время кланового боя. */
export class BossHud {
  private readonly root: HTMLDivElement;
  private readonly nameEl: HTMLDivElement;
  private readonly hpBar: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  private readonly timerEl: HTMLDivElement;
  private readonly dmgEl: HTMLDivElement;
  private readonly finishBtn: HTMLButtonElement;
  private acc = 0;
  private shown = false;

  constructor(host: HTMLElement, handlers: BossHudHandlers) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'left:12px', 'right:12px',
      'top:calc(8px + env(safe-area-inset-top))',
      'display:none', 'flex-direction:column', 'gap:5px',
      'padding:9px 11px', 'border-radius:9px',
      'background:rgba(20,0,8,0.78)', 'border:1px solid rgba(255,0,85,0.45)',
      'font-family:ui-monospace,monospace', 'pointer-events:none',
      'z-index:9995',
    ].join(';');

    this.nameEl = document.createElement('div');
    this.nameEl.textContent = 'КЛАНОВЫЙ БОСС';
    this.nameEl.style.cssText = 'color:#FF0055;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.14em';

    this.hpBar = document.createElement('div');
    this.hpBar.style.cssText =
      'height:4px;background:rgba(191,239,245,0.14);border-radius:2px;overflow:hidden';

    this.hpFill = document.createElement('div');
    this.hpFill.style.cssText = 'height:100%;width:100%;background:#FF0055';
    this.hpBar.appendChild(this.hpFill);

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:space-between;gap:10px';

    this.timerEl = document.createElement('div');
    this.timerEl.textContent = '0:45';
    this.timerEl.style.cssText = 'color:rgba(191,239,245,0.65);font:10px/1 ui-monospace,monospace';

    this.dmgEl = document.createElement('div');
    this.dmgEl.textContent = 'УРОН 0';
    this.dmgEl.style.cssText = 'color:#FFB300;font:700 10px/1 ui-monospace,monospace';

    row.appendChild(this.timerEl);
    row.appendChild(this.dmgEl);

    this.finishBtn = document.createElement('button');
    this.finishBtn.textContent = 'ЗАВЕРШИТЬ';
    this.finishBtn.style.cssText = [
      'display:none', 'margin-top:4px', 'padding:10px', 'border-radius:7px',
      'background:transparent', 'border:1px solid rgba(0,243,255,0.7)',
      'color:#00F3FF', 'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.14em', 'cursor:pointer', 'pointer-events:auto',
    ].join(';');
    this.finishBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      handlers.onFinish();
    });

    this.root.appendChild(this.nameEl);
    this.root.appendChild(this.hpBar);
    this.root.appendChild(row);
    this.root.appendChild(this.finishBtn);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.root.style.display = visible ? 'flex' : 'none';
    this.finishBtn.style.display = 'none';
  }

  update(world: World, dtMs: number): void {
    if (!this.shown) return;

    this.acc += dtMs;
    if (this.acc < 120) return;
    this.acc = 0;

    const st = world.store;
    let hp = -1;
    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 1 && st.kind[i] === 7) hp = st.hp[i];
    }

    const cur = hp < 0 ? 0 : hp >> 10;
    const frac = Math.max(0, Math.min(1, cur / CLAN_BOSS_HP));
    this.hpFill.style.width = `${(frac * 100).toFixed(1)}%`;

    const sec = Math.ceil(world.run.bossFightTicks / 120);
    this.timerEl.textContent = `0:${String(Math.max(0, sec)).padStart(2, '0')}`;
    this.dmgEl.textContent = `УРОН ${world.run.bossFightDamage}`;

    if (world.run.bossFightOver) {
      this.nameEl.textContent = `БОЙ ЗАВЕРШЁН · УРОН ${world.run.bossFightDamage}`;
      this.finishBtn.style.display = 'block';
      this.finishBtn.textContent = 'ЗАБРАТЬ РЕЗУЛЬТАТ';
    }
  }
}
