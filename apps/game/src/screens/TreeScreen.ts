import { ATTRIBUTES, BOOSTS, attrCost, boostCost, percentOf } from '@vb/sim';
import type { TreeStore } from '../progression/TreeStore';
import type { SaveStore } from '../save/SaveStore';
import { screenShell } from '../ui/kit';

interface Column {
  id: string;
  name: string;
  cards: typeof BOOSTS;
}

/**
 * Дерево развития: десять вертикальных колонок-ветвей, внутри — узлы
 * сверху вниз. Связи рисуются линиями, купленные узлы светятся.
 */
export class TreeScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private readonly tree: TreeStore;
  private readonly save: SaveStore;
  private readonly onBack: () => void;
  private readonly onChanged: () => void;
  private statusText = '';

  constructor(
    host: HTMLElement,
    tree: TreeStore,
    save: SaveStore,
    onBack: () => void,
    onChanged: () => void,
  ) {
    this.tree = tree;
    this.save = save;
    this.onBack = onBack;
    this.onChanged = onChanged;

    const shell = screenShell('ДЕРЕВО РАЗВИТИЯ', onBack, 'СВАЙП ВЛЕВО-ВПРАВО');
    this.root = shell.root;
    this.body = shell.body;

    this.status = document.createElement('div');
    this.status.style.cssText = [
      'flex-shrink:0', 'padding:0 15px 8px',
      'color:rgba(191,239,245,0.6)', 'font:9px/1.4 ui-monospace,monospace',
      'min-height:12px',
    ].join(';');

    this.root.appendChild(this.status);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.statusText = '';
      this.render();
    }
  }

  private say(text: string): void {
    this.statusText = text;
    this.status.textContent = text;
  }

  private columns(): Column[] {
    const out: Column[] = [];
    const seen = new Set<string>();

    for (const card of BOOSTS) {
      if (seen.has(card.branchId)) continue;
      seen.add(card.branchId);

      const cards = BOOSTS.filter((c) => c.branchId === card.branchId).sort(
        (a, b) => a.tier - b.tier,
      );

      out.push({ id: card.branchId, name: card.branchName, cards });
    }

    return out;
  }

  private render(): void {
    this.body.textContent = '';

    const bits = this.save.data.totals.bits;
    const total = this.tree.totalBoostLevels();

    // — Шапка —
    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'gap:8px', 'margin-bottom:11px',
      'padding:9px 11px', 'border-radius:9px',
      'border:1px solid rgba(0,243,255,0.2)',
      'background:linear-gradient(160deg, rgba(0,36,48,0.5), rgba(0,0,0,0.5))',
      'font:9px/1.4 ui-monospace,monospace',
    ].join(';');

    const l1 = document.createElement('div');
    l1.textContent = `БИТЫ ${bits}`;
    l1.style.cssText = 'flex:1;color:#FFB300;font-weight:700;letter-spacing:0.06em';

    const l2 = document.createElement('div');
    l2.textContent = `УЗЛОВ ${total} / ${BOOSTS.length * 5}`;
    l2.style.cssText = 'color:rgba(191,239,245,0.6);letter-spacing:0.06em';

    head.appendChild(l1);
    head.appendChild(l2);
    this.body.appendChild(head);

    // — Атрибуты —
    this.body.appendChild(this.sectionTitle('АТРИБУТЫ · по очку за уровень аккаунта'));

    const attrRow = document.createElement('div');
    attrRow.style.cssText = 'display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap';

    for (let i = 0; i < ATTRIBUTES.length; i++) {
      const attr = ATTRIBUTES[i];
      const level = this.tree.attrLevel(i);
      const price = attrCost(attr, level);
      const maxed = level >= attr.maxLevel;
      const affordable = !maxed && bits >= price;

      const box = document.createElement('button');
      box.style.cssText = [
        'flex:1 0 30%', 'padding:9px 8px', 'border-radius:8px', 'text-align:left',
        'background:rgba(0,0,0,0.4)', 'cursor:pointer',
        `border:1px solid ${maxed ? 'rgba(0,255,156,0.5)' : affordable ? 'rgba(0,243,255,0.6)' : 'rgba(191,239,245,0.12)'}`,
      ].join(';');

      const nm = document.createElement('div');
      nm.textContent = attr.name;
      nm.style.cssText =
        'color:#00F3FF;font:700 9px/1.2 ui-monospace,monospace;letter-spacing:0.08em';

      const lv = document.createElement('div');
      lv.textContent = `${level} / ${attr.maxLevel}  ·  +${attr.perLevel}%`;
      lv.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.5);font:8px/1.3 ui-monospace,monospace';

      const pr = document.createElement('div');
      pr.textContent = maxed ? 'МАКСИМУМ' : `${price} БИТ`;
      pr.style.cssText = [
        'margin-top:3px',
        `color:${maxed ? 'rgba(0,255,156,0.7)' : affordable ? 'rgba(255,179,0,0.85)' : 'rgba(255,0,85,0.6)'}`,
        'font:700 8px/1 ui-monospace,monospace',
      ].join(';');

      box.appendChild(nm);
      box.appendChild(lv);
      box.appendChild(pr);

      if (!maxed) {
        box.addEventListener('click', (e) => {
          e.stopPropagation();
          this.say(this.tree.buyAttr(i));
          this.onChanged();
          this.render();
        });
      }

      attrRow.appendChild(box);
    }

    this.body.appendChild(attrRow);

    // — Ветви —
    this.body.appendChild(this.sectionTitle('ВЕТВИ · свайп по колонкам'));

    const scroller = document.createElement('div');
    scroller.style.cssText = [
      'display:flex', 'gap:7px', 'overflow-x:auto', 'padding-bottom:10px',
      '-webkit-overflow-scrolling:touch', 'scroll-snap-type:x proximity',
    ].join(';');

    for (const col of this.columns()) {
      scroller.appendChild(this.column(col, bits));
    }

    this.body.appendChild(scroller);

    const note = document.createElement('div');
    note.textContent =
      'Узел открывается после предыдущего. Каждый уровень даёт процент к своему бонусу, потолки не дают сломать баланс.';
    note.style.cssText =
      'margin-top:8px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }

  private column(col: Column, bits: number): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.style.cssText = [
      'flex:0 0 118px', 'scroll-snap-align:start',
      'padding:8px 7px', 'border-radius:9px',
      'border:1px solid rgba(0,243,255,0.14)',
      'background:rgba(0,0,0,0.35)',
    ].join(';');

    const bought = col.cards.filter((c) => this.tree.levelOf(c.id) > 0).length;

    const name = document.createElement('div');
    name.textContent = col.name;
    name.style.cssText = [
      'text-align:center', 'margin-bottom:2px',
      'color:#00F3FF', 'font:700 8px/1.2 ui-monospace,monospace',
      'letter-spacing:0.06em',
    ].join(';');

    const progress = document.createElement('div');
    progress.textContent = `${bought} / ${col.cards.length}`;
    progress.style.cssText = [
      'text-align:center', 'margin-bottom:8px',
      'color:rgba(191,239,245,0.4)', 'font:7px/1 ui-monospace,monospace',
    ].join(';');

    wrap.appendChild(name);
    wrap.appendChild(progress);

    for (let i = 0; i < col.cards.length; i++) {
      const card = col.cards[i];
      const level = this.tree.levelOf(card.id);
      const unlocked = this.tree.unlocked(card.id);
      const price = boostCost(card, level);
      const maxed = level >= card.maxLevel;
      const affordable = unlocked && !maxed && bits >= price;

      if (i > 0) {
        const link = document.createElement('div');
        link.style.cssText = [
          'height:9px', 'width:1px', 'margin:0 auto',
          `background:${level > 0 ? 'rgba(0,243,255,0.75)' : 'rgba(191,239,245,0.14)'}`,
        ].join(';');
        wrap.appendChild(link);
      }

      const node = document.createElement('button');
      node.style.cssText = [
        'width:100%', 'padding:6px 5px', 'border-radius:6px', 'text-align:center',
        'background:transparent', 'cursor:pointer',
        `border:1px solid ${
          level > 0 ? 'rgba(0,243,255,0.8)'
            : unlocked ? 'rgba(0,243,255,0.34)'
              : 'rgba(191,239,245,0.1)'
        }`,
        level > 0 ? 'box-shadow:0 0 10px rgba(0,243,255,0.16) inset' : '',
      ].join(';');

      const nm = document.createElement('div');
      nm.textContent = card.name;
      nm.style.cssText = [
        `color:${level > 0 ? '#00F3FF' : unlocked ? 'rgba(191,239,245,0.7)' : 'rgba(191,239,245,0.25)'}`,
        'font:700 7px/1.25 ui-monospace,monospace', 'letter-spacing:0.04em',
      ].join(';');

      const pl = document.createElement('div');
      pl.textContent = `+${card.perLevel}%  ·  ${level}/${card.maxLevel}`;
      pl.style.cssText = [
        'margin-top:2px',
        `color:${level > 0 ? 'rgba(0,255,156,0.7)' : 'rgba(191,239,245,0.35)'}`,
        'font:7px/1.2 ui-monospace,monospace',
      ].join(';');

      const pc = document.createElement('div');
      pc.textContent = maxed ? 'МАКС' : unlocked ? `${price}` : 'ЗАКРЫТ';
      pc.style.cssText = [
        'margin-top:3px',
        `color:${maxed ? 'rgba(0,255,156,0.6)' : affordable ? 'rgba(255,179,0,0.85)' : 'rgba(255,0,85,0.45)'}`,
        'font:700 7px/1 ui-monospace,monospace',
      ].join(';');

      node.appendChild(nm);
      node.appendChild(pl);
      node.appendChild(pc);

      if (affordable) {
        node.addEventListener('click', (e) => {
          e.stopPropagation();
          this.say(this.tree.buyBoost(card.id));
          this.onChanged();
          this.render();
        });
      }

      wrap.appendChild(node);
    }

    return wrap;
  }

  private sectionTitle(text: string): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'margin:4px 0 8px', 'color:rgba(0,243,255,0.7)',
      'font:700 9px/1.2 ui-monospace,monospace', 'letter-spacing:0.16em',
    ].join(';');
    return el;
  }
}

void percentOf;
