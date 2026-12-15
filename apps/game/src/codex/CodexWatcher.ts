import { contentRegistry } from '@vb/sim';
import type { World } from '@vb/sim';
import type { CodexStore } from './CodexStore';
import { buildCodex, type CodexEntry } from '@vb/sim';

const SHOW_MS = 5200;

/**
 * Следит за ареной: как только появляется новый вид противника, ставит
 * его в кодекс и один раз показывает подсказку, как его бить.
 */
export class CodexWatcher {
  private readonly root: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly store: CodexStore;
  private readonly lookup = new Map<number, CodexEntry>();
  private readonly npcLookup = new Map<string, CodexEntry>();
  private timer = 0;
  private acc = 0;

  constructor(host: HTMLElement, store: CodexStore) {
    this.store = store;

    for (const e of buildCodex()) {
      if (e.kind !== 9) this.lookup.set(e.kind, e);
      this.npcLookup.set(e.id, e);
    }

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'left:50%', 'transform:translateX(-50%)',
      'top:calc(64px + env(safe-area-inset-top))',
      'width:min(88vw,352px)', 'display:none', 'flex-direction:column',
      'gap:5px', 'padding:10px 12px', 'border-radius:10px',
      'border:1px solid rgba(180,75,255,0.6)',
      'background:rgba(12,4,22,0.9)',
      'box-shadow:0 0 24px rgba(180,75,255,0.18)',
      'pointer-events:none', 'z-index:9995', 'box-sizing:border-box',
      'font-family:ui-monospace,monospace',
    ].join(';');

    this.title = document.createElement('div');
    this.title.style.cssText = [
      'color:#B44BFF', 'font:700 10px/1.2 ui-monospace,monospace',
      'letter-spacing:0.12em',
    ].join(';');

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'color:#BFEFF5', 'font:10px/1.45 ui-monospace,monospace',
      'white-space:pre-line',
    ].join(';');

    this.root.appendChild(this.title);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  /** Вызывать каждый кадр боя. Дешёвая проверка: раз в 200 мс. */
  poll(world: World, dtMs: number): void {
    this.acc += dtMs;
    if (this.acc < 200) return;
    this.acc = 0;

    const st = world.store;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;

      const kind = st.kind[i];
      if (kind === 1 || kind === 8) continue;

      let entry: CodexEntry | undefined;

      if (kind === 9) {
        const def = contentRegistry.npcAt(st.defIndex[i]);
        if (def !== null) entry = this.npcLookup.get(def.id);
      } else {
        entry = this.lookup.get(kind);
      }

      if (entry === undefined) continue;
      if (this.store.markSeen(entry.id)) this.show(entry);
    }
  }

  private show(entry: CodexEntry): void {
    this.title.textContent = `НОВЫЙ ОБРАЗЕЦ · ${entry.name}`;
    this.body.textContent = `${entry.threat}\n▸ ${entry.tip}\n+${entry.reward} БИТ`;

    this.root.style.display = 'flex';
    this.timer = SHOW_MS;
  }

  tickToast(dtMs: number): void {
    if (this.timer <= 0) return;
    this.timer -= dtMs;
    if (this.timer <= 0) this.root.style.display = 'none';
  }

  hide(): void {
    this.timer = 0;
    this.root.style.display = 'none';
  }
}
