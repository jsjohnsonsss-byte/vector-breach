import { CLAN_BOSSES, bossOfDay, bossOrder } from '@vb/sim';
import { screenShell } from '../ui/kit';

function dayNow(): number {
  return Math.floor(Date.now() / 86400000);
}

function hoursToNext(): number {
  const ms = Date.now() % 86400000;
  return Math.ceil((86400000 - ms) / 3600000);
}

/**
 * Стражи суток: сегодняшний вынесен крупно с предвестником и
 * слабостью, ниже роспись всех тридцати по порядку ротации.
 */
export class BossesScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;

  constructor(host: HTMLElement, onBack: () => void) {
    const shell = screenShell('СТРАЖИ РЕШЁТКИ', onBack, 'РОТАЦИЯ 30 СУТОК');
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

    const day = dayNow();
    const today = bossOfDay(day);
    const order = bossOrder(day);

    // — Сегодняшний страж —
    const hero = document.createElement('div');
    hero.style.cssText = [
      'padding:16px 14px', 'margin-bottom:14px', 'border-radius:12px',
      'border:1px solid rgba(255,0,85,0.55)',
      'background:radial-gradient(circle at 50% 0%, rgba(60,0,18,0.85), rgba(8,2,6,0.95) 70%)',
      'box-shadow:0 0 28px rgba(255,0,85,0.14)',
    ].join(';');

    const label = document.createElement('div');
    label.textContent = `СУТКИ ${order} / 30   ·   ДО СМЕНЫ ${hoursToNext()} Ч`;
    label.style.cssText = [
      'color:rgba(255,0,85,0.65)',
      'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
    ].join(';');

    const name = document.createElement('div');
    name.textContent = today.name;
    name.style.cssText = [
      'margin-top:9px', 'color:#FF0055',
      'font:700 21px/1.15 ui-monospace,monospace', 'letter-spacing:0.1em',
      'text-shadow:0 0 18px rgba(255,0,85,0.6)',
    ].join(';');

    const omen = document.createElement('div');
    omen.textContent = today.omen;
    omen.style.cssText = [
      'margin-top:11px', 'color:rgba(191,239,245,0.8)',
      'font:11px/1.65 ui-monospace,monospace',
      'padding-left:10px', 'border-left:1px solid rgba(255,0,85,0.4)',
    ].join(';');

    const whisper = document.createElement('div');
    whisper.textContent = `ШЁПОТ РЕШЁТКИ · ${today.whisper}`;
    whisper.style.cssText = [
      'margin-top:12px', 'color:rgba(0,243,255,0.85)',
      'font:9px/1.5 ui-monospace,monospace', 'letter-spacing:0.04em',
    ].join(';');

    const power = document.createElement('div');
    power.textContent = `ЗАПАС ПРОЧНОСТИ ×${(today.hpMulQ / 1024).toFixed(2)}`;
    power.style.cssText = [
      'margin-top:9px', 'color:rgba(255,179,0,0.7)',
      'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
    ].join(';');

    hero.appendChild(label);
    hero.appendChild(name);
    hero.appendChild(omen);
    hero.appendChild(whisper);
    hero.appendChild(power);
    this.body.appendChild(hero);

    const note = document.createElement('div');
    note.textContent =
      'Страж ждёт в разделе клана. Четыре попытки в сутки, урон записывается в общий вклад.';
    note.style.cssText = [
      'margin-bottom:14px', 'padding:8px 10px', 'border-radius:8px',
      'background:rgba(0,0,0,0.4)', 'border:1px solid rgba(0,243,255,0.14)',
      'color:rgba(191,239,245,0.45)', 'font:9px/1.5 ui-monospace,monospace',
    ].join(';');
    this.body.appendChild(note);

    // — Роспись ротации —
    const caption = document.createElement('div');
    caption.textContent = 'РОСПИСЬ РОТАЦИИ';
    caption.style.cssText = [
      'margin:0 0 8px', 'color:rgba(0,243,255,0.7)',
      'font:700 9px/1.2 ui-monospace,monospace', 'letter-spacing:0.2em',
    ].join(';');
    this.body.appendChild(caption);

    for (let i = 0; i < CLAN_BOSSES.length; i++) {
      const def = CLAN_BOSSES[i];
      const isToday = def.id === today.id;
      const daysAhead = (i - (order - 1) + CLAN_BOSSES.length) % CLAN_BOSSES.length;

      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:9px',
        'padding:8px 10px', 'margin-bottom:4px', 'border-radius:7px',
        `border:1px solid ${isToday ? 'rgba(255,0,85,0.7)' : 'rgba(191,239,245,0.08)'}`,
        `background:${isToday ? 'rgba(40,0,14,0.6)' : 'rgba(0,0,0,0.3)'}`,
      ].join(';');

      const idx = document.createElement('div');
      idx.textContent = String(i + 1).padStart(2, '0');
      idx.style.cssText = [
        'min-width:20px',
        `color:${isToday ? '#FF0055' : 'rgba(191,239,245,0.28)'}`,
        'font:700 8px/1 ui-monospace,monospace',
      ].join(';');

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = def.name;
      nm.style.cssText = [
        `color:${isToday ? '#FF0055' : 'rgba(191,239,245,0.72)'}`,
        'font:700 9px/1.3 ui-monospace,monospace', 'letter-spacing:0.05em',
      ].join(';');

      const om = document.createElement('div');
      om.textContent = def.omen;
      om.style.cssText = [
        'margin-top:2px', 'color:rgba(191,239,245,0.3)',
        'font:8px/1.35 ui-monospace,monospace',
        'overflow:hidden', 'text-overflow:ellipsis', 'white-space:nowrap',
      ].join(';');

      info.appendChild(nm);
      info.appendChild(om);

      const when = document.createElement('div');
      when.textContent = isToday ? 'СЕГОДНЯ' : daysAhead === 1 ? 'ЗАВТРА' : `+${daysAhead} дн`;
      when.style.cssText = [
        `color:${isToday ? '#FF0055' : 'rgba(191,239,245,0.28)'}`,
        'font:700 7px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
        'white-space:nowrap',
      ].join(';');

      row.appendChild(idx);
      row.appendChild(info);
      row.appendChild(when);
      this.body.appendChild(row);
    }
  }
}
