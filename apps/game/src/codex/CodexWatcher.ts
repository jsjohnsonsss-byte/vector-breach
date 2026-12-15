import { contentRegistry } from '@vb/sim';
import type { World } from '@vb/sim';
import { buildCodex, type CodexEntry } from '@vb/sim';
import type { CodexStore } from './CodexStore';

const SHOW_MS = 9000;

/**
 * Следит за ареной: новый вид противника попадает в кодекс и один раз
 * показывает карточку. Пока карточка открыта, `blocking` = true —
 * main.ts останавливает симуляцию, чтобы игрок успел прочитать.
 * Тап по карточке закрывает её и возвращает игру.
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
  private shown = false;

  constructor(host: HTMLElement, store: CodexStore) {
    this.store = store;

    for (const e of buildCodex()) {
      if (e.kind !== 9) this.lookup.set(e.kind, e);
      this.npcLookup.set(e.id, e);
    }

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'left:50%', 'transform:translateX(-50%)',
      'top:calc(56px + env(safe-area-inset-top))',
      'width:min(90vw,360px)', 'display:none', 'flex-direction:column',
      'gap:5px', 'padding:11px 13px', 'border-radius:11px',
      'border:1px solid rgba(180,75,255,0.7)',
      'background:rgba(12,4,22,0.96)',
      'box-shadow:0 0 28px rgba(180,75,255,0.22)',
      'pointer-events:auto', 'z-index:9996', 'box-sizing:border-box',
      'font-family:ui-monospace,monospace', 'cursor:pointer',
    ].join(';');

    this.title = document.createElement('div');
    this.title.style.cssText = [
      'color:#B44BFF', 'font:700 10px/1.2 ui-monospace,monospace',
      'letter-spacing:0.12em',
    ].join(';');

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'color:#BFEFF5', 'font:10px/1.5 ui-monospace,monospace',
      'white-space:pre-line',
    ].join(';');

    const hint = document.createElement('div');
    hint.textContent = 'ТАП — ПРОДОЛЖИТЬ';
    hint.style.cssText = [
      'margin-top:4px', 'color:rgba(0,243,255,0.55)',
      'font:7px/1 ui-monospace,monospace', 'letter-spacing:0.18em',
    ].join(';');

    this.root.appendChild(this.title);
    this.root.appendChild(this.body);
    this.root.appendChild(hint);

    this.root.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.dismiss();
    });

    host.appendChild(this.root);
  }

  /** Игра должна стоять, пока карточка открыта. */
  get blocking(): boolean {
    return this.shown;
  }

  poll(world: World, dtMs: number): void {
    if (this.shown) return;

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
      if (this.store.markSeen(entry.id)) {
        this.show(entry);
        return;
      }
    }
  }

  private show(entry: CodexEntry): void {
    this.title.textContent = `НОВЫЙ ОБРАЗЕЦ · ${entry.name}`;
    this.body.textContent = `${entry.threat}\n▸ ${entry.tip}\n+${entry.reward} БИТ`;

    this.root.style.display = 'flex';
    this.shown = true;
    this.timer = SHOW_MS;
  }

  tickToast(dtMs: number): void {
    if (!this.shown) return;

    this.timer -= dtMs;
    if (this.timer <= 0) this.dismiss();
  }

  dismiss(): void {
    this.shown = false;
    this.timer = 0;
    this.root.style.display = 'none';
  }

  hide(): void {
    this.dismiss();
  }
}
