import type { World } from '@vb/sim';
import { CARD_DEFS, rerollPrice } from '@vb/sim';

const CLASS_COLORS = ['#00F3FF', '#FF0055', '#B44BFF', '#FF7700'];
const CLASS_NAMES = ['КИНЕТИКА', 'РЕЗОНАНС', 'АНОМАЛИЯ', 'ТАКТ'];

/** Выбор 1 из 3 карт между секторами. Тексты карт — из пака cards.json. */
export class CardPickScreen {
  private readonly root: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly footer: HTMLDivElement;
  private readonly onPick: (slot: number) => void;
  private readonly onReroll: () => void;

  constructor(host: HTMLElement, onPick: (slot: number) => void, onReroll: () => void) {
    this.onPick = onPick;
    this.onReroll = onReroll;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'align-items:center', 'justify-content:center', 'gap:11px',
      'padding:20px', 'box-sizing:border-box',
      'background:rgba(4,6,10,0.94)',
      'pointer-events:auto', 'z-index:9993', 'font-family:ui-monospace,monospace',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = 'МОДУЛЬ';
    title.style.cssText =
      'color:#00F3FF;font:700 15px/1 ui-monospace,monospace;letter-spacing:0.24em;margin-bottom:4px';

    const sub = document.createElement('div');
    sub.textContent = 'Выбери один из трёх';
    sub.style.cssText =
      'color:rgba(191,239,245,0.5);font:10px/1 ui-monospace,monospace;letter-spacing:0.1em;margin-bottom:8px';

    this.list = document.createElement('div');
    this.list.style.cssText = 'display:flex;flex-direction:column;gap:9px;width:100%;max-width:400px';

    this.footer = document.createElement('div');
    this.footer.style.cssText =
      'color:rgba(191,239,245,0.55);font:10px/1.4 ui-monospace,monospace;text-align:center';

    this.root.appendChild(title);
    this.root.appendChild(sub);
    this.root.appendChild(this.list);
    this.root.appendChild(this.footer);
    host.appendChild(this.root);
  }

  show(world: World): void {
    this.root.style.display = 'flex';
    this.render(world);
  }

  hide(): void {
    this.root.style.display = 'none';
  }

  private render(world: World): void {
    const d = world.run;
    const price = rerollPrice();
    this.list.textContent = '';

    for (let slot = 0; slot < d.offerCount; slot++) {
      const idx = d.offerIds[slot];
      const def = CARD_DEFS[idx];
      const lvl = d.cardLevels[idx];
      const color = CLASS_COLORS[def.cls];

      const card = document.createElement('button');
      card.style.cssText = [
        'display:block', 'width:100%', 'text-align:left', 'padding:12px 14px',
        'background:rgba(0,0,0,0.55)', 'border-radius:9px',
        `border:1px solid ${color}66`, 'cursor:pointer',
      ].join(';');

      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px';

      const name = document.createElement('div');
      name.textContent = def.name;
      name.style.cssText = `color:${color};font:700 12px/1.25 ui-monospace,monospace;letter-spacing:0.06em`;

      const dots = document.createElement('div');
      dots.textContent = '◆'.repeat(lvl) + '◇'.repeat(3 - lvl);
      dots.style.cssText = `color:${color};font:11px/1 ui-monospace,monospace`;

      top.appendChild(name);
      top.appendChild(dots);

      const cls = document.createElement('div');
      cls.textContent = CLASS_NAMES[def.cls];
      cls.style.cssText =
        'margin-top:4px;color:rgba(191,239,245,0.42);font:9px/1 ui-monospace,monospace;letter-spacing:0.16em';

      const desc = document.createElement('div');
      desc.textContent = def.short;
      desc.style.cssText =
        'margin-top:7px;color:#BFEFF5;font:11px/1.4 ui-monospace,monospace;opacity:0.86';

      card.appendChild(top);
      card.appendChild(cls);
      card.appendChild(desc);
      card.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.onPick(slot);
      });

      this.list.appendChild(card);
    }

    const canReroll = d.rerollsLeft > 0 && d.cash >= price;
    const reroll = document.createElement('button');
    reroll.textContent = `РЕРОЛЛ (${price} КЭША) · осталось ${d.rerollsLeft}`;
    reroll.disabled = !canReroll;
    reroll.style.cssText = [
      'margin-top:10px', 'padding:10px 16px', 'border-radius:8px',
      'background:transparent',
      `border:1px solid ${canReroll ? 'rgba(0,243,255,0.6)' : 'rgba(191,239,245,0.18)'}`,
      `color:${canReroll ? '#00F3FF' : 'rgba(191,239,245,0.35)'}`,
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
      'cursor:pointer',
    ].join(';');
    if (canReroll) {
      reroll.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.onReroll();
      });
    }
    this.list.appendChild(reroll);

    this.footer.textContent = `КЭШ ${d.cash}  ·  СЕКТОР ${d.sectorIndex}`;
  }
}
