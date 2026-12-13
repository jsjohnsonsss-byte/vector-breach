import type { AdminStore } from './AdminStore';
import { EnemyEditor } from './EnemyEditor';
import { BalanceEditor } from './BalanceEditor';
import { CardsEditor } from './CardsEditor';
import { actionButton, panel } from './ui';

type Tab = 'enemies' | 'balance' | 'cards' | 'data';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'enemies', label: 'ВРАГИ' },
  { id: 'balance', label: 'БАЛАНС' },
  { id: 'cards', label: 'КАРТЫ' },
  { id: 'data', label: 'ДАННЫЕ' },
];

/** Полноэкранный редактор: вкладки, правки на лету, экспорт и импорт. */
export class AdminScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private readonly enemyTab: EnemyEditor;
  private readonly balanceTab: BalanceEditor;
  private readonly cardsTab: CardsEditor;
  private readonly dataTab: HTMLDivElement;
  private readonly textarea: HTMLTextAreaElement;

  private tab: Tab = 'enemies';

  constructor(host: HTMLElement, private readonly store: AdminStore, onBack: () => void) {
    this.enemyTab = new EnemyEditor(store);
    this.balanceTab = new BalanceEditor(store);
    this.cardsTab = new CardsEditor(store);

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.98)', 'z-index:9992',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:calc(12px + env(safe-area-inset-top)) 14px 10px',
      'border-bottom:1px solid rgba(0,243,255,0.18)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = 'НАЗАД';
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
    caption.textContent = 'АДМИНКА';
    caption.style.cssText = 'font:700 12px/1 ui-monospace,monospace;letter-spacing:0.2em;color:#FFB300';

    const mode = document.createElement('div');
    mode.textContent = 'ЛОКАЛЬНО';
    mode.style.cssText =
      'margin-left:auto;color:rgba(191,239,245,0.35);font:9px/1 ui-monospace,monospace;letter-spacing:0.12em';

    head.appendChild(back);
    head.appendChild(caption);
    head.appendChild(mode);

    const tabs = document.createElement('div');
    tabs.style.cssText = [
      'display:flex', 'gap:6px', 'padding:8px 14px',
      'border-bottom:1px solid rgba(0,243,255,0.1)',
    ].join(';');

    for (const t of TABS) {
      const b = document.createElement('button');
      b.textContent = t.label;
      b.style.cssText = [
        'flex:1', 'padding:8px 6px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent', 'border:1px solid rgba(0,243,255,0.22)',
        'color:rgba(191,239,245,0.6)',
        'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
      ].join(';');
      b.dataset.tab = t.id;
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.tab = t.id;
        this.render();
      });
      tabs.appendChild(b);
    }

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:12px 14px calc(20px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.status = document.createElement('div');
    this.status.style.cssText =
      'padding:0 14px 10px;color:rgba(191,239,245,0.4);font:9px/1.4 ui-monospace,monospace';

    this.dataTab = document.createElement('div');

    this.textarea = document.createElement('textarea');
    this.textarea.style.cssText = [
      'width:100%', 'box-sizing:border-box', 'min-height:190px',
      'padding:10px', 'border-radius:8px',
      'background:rgba(0,8,12,0.95)', 'border:1px solid rgba(0,243,255,0.25)',
      'color:#BFEFF5', 'font:10px/1.4 ui-monospace,monospace',
      'outline:none', 'resize:vertical',
    ].join(';');
    this.textarea.addEventListener('pointerdown', (e) => e.stopPropagation());

    this.buildDataTab();

    this.root.appendChild(head);
    this.root.appendChild(tabs);
    this.root.appendChild(this.body);
    this.root.appendChild(this.status);
    host.appendChild(this.root);
  }

  private buildDataTab(): void {
    this.dataTab.appendChild(panel('ЭКСПОРТ / ИМПОРТ ПРАВОК'));

    const hint = document.createElement('div');
    hint.textContent =
      'Экспорт выдаёт JSON текущих правок. Скопируй его в файл на компьютере или вставь чужой и нажми «ИМПОРТ».';
    hint.style.cssText =
      'margin-bottom:10px;color:rgba(191,239,245,0.4);font:9px/1.5 ui-monospace,monospace';

    this.dataTab.appendChild(hint);
    this.dataTab.appendChild(this.textarea);

    this.dataTab.appendChild(
      actionButton('ВЫГРУЗИТЬ В ПОЛЕ', () => {
        this.textarea.value = this.store.exportJson();
        this.say(`выгружено · правок ${this.store.patchCount()}`);
      }),
    );

    this.dataTab.appendChild(
      actionButton('КОПИРОВАТЬ', () => {
        const text = this.textarea.value.trim().length > 0 ? this.textarea.value : this.store.exportJson();
        this.textarea.value = text;
        this.copy(text);
      }),
    );

    this.dataTab.appendChild(
      actionButton(
        'ИМПОРТ',
        () => {
          const res = this.store.importJson(this.textarea.value);
          if (res.ok) {
            this.say(`импортировано · правок ${this.store.patchCount()}`);
            this.render();
          } else {
            this.say(`ошибка: ${res.error}`);
          }
        },
        true,
      ),
    );

    this.dataTab.appendChild(
      actionButton('СБРОСИТЬ ВСЕ ПРАВКИ', () => {
        this.store.resetAll();
        this.textarea.value = '';
        this.say('правки сброшены');
        this.render();
      }),
    );
  }

  private copy(text: string): void {
    if (navigator.clipboard !== undefined && navigator.clipboard.writeText !== undefined) {
      navigator.clipboard
        .writeText(text)
        .then(() => this.say('скопировано в буфер'))
        .catch(() => this.say('не удалось скопировать, выдели вручную'));
      return;
    }
    this.say('буфер недоступен, выдели вручную');
  }

  private say(text: string): void {
    this.status.textContent = text;
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.status.textContent = '';
      this.render();
      this.say(`правок: ${this.store.patchCount()}`);
    }
  }

  private render(): void {
    this.body.textContent = '';

    const buttons = this.root.querySelectorAll<HTMLButtonElement>('button[data-tab]');
    buttons.forEach((b) => {
      const active = b.dataset.tab === this.tab;
      b.style.borderColor = active ? 'rgba(0,243,255,0.85)' : 'rgba(0,243,255,0.22)';
      b.style.color = active ? '#00F3FF' : 'rgba(191,239,245,0.6)';
    });

    if (this.tab === 'enemies') this.enemyTab.mount(this.body);
    else if (this.tab === 'balance') this.balanceTab.mount(this.body);
    else if (this.tab === 'cards') this.cardsTab.mount(this.body);
    else this.body.appendChild(this.dataTab);
  }
}
