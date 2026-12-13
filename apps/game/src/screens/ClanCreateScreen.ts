import type { ClanSystem } from '../clan/ClanSystem';
import {
  CLAN_MIN_LEVEL,
  CLAN_NAME_MAX,
  CLAN_TAG_MAX,
} from '../clan/ClanSystem';
import { drawEmblem, randomEmblem } from '../clan/EmblemCanvas';
import type { ClanEmblem } from '../clan/ClanTypes';
import { t } from '../ui/i18n';

/** Создание клана: название, тег, генератор эмблемы с предпросмотром. */
export class ClanCreateScreen {
  private readonly root: HTMLDivElement;
  private readonly system: ClanSystem;
  private readonly onCreate: () => void;

  private nameInput!: HTMLInputElement;
  private tagInput!: HTMLInputElement;
  private canvas!: HTMLCanvasElement;
  private note!: HTMLDivElement;
  private emblem: ClanEmblem = randomEmblem(Date.now() >>> 0);

  constructor(host: HTMLElement, system: ClanSystem, onBack: () => void, onCreate: () => void) {
    this.system = system;
    this.onCreate = onCreate;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(5,5,8,0.97)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:12px',
      'padding:calc(12px + env(safe-area-inset-top)) 16px 12px',
      'border-bottom:1px solid rgba(0,243,255,0.18)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = t('back');
    back.style.cssText = [
      'padding:8px 14px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = 'СОЗДАНИЕ КЛАНА';
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    const body = document.createElement('div');
    body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:16px 16px calc(24px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    body.appendChild(this.buildForm());

    this.root.appendChild(head);
    this.root.appendChild(body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    if (visible) {
      this.emblem = randomEmblem(Date.now() >>> 0);
      this.nameInput.value = '';
      this.tagInput.value = '';
      this.draw();
      this.note.textContent = this.system.canCreate()
        ? `требуется ${CLAN_MIN_LEVEL}-й уровень · создание бесплатно в локальном режиме`
        : `нужен ${CLAN_MIN_LEVEL}-й уровень аккаунта`;
    }
    this.root.style.display = visible ? 'flex' : 'none';
  }

  private buildForm(): HTMLDivElement {
    const wrap = document.createElement('div');

    const preview = document.createElement('div');
    preview.style.cssText = 'display:flex;justify-content:center;margin-bottom:14px';

    this.canvas = document.createElement('canvas');
    preview.appendChild(this.canvas);

    const rowName = this.labeled('НАЗВАНИЕ');
    this.nameInput = document.createElement('input');
    this.nameInput.type = 'text';
    this.nameInput.maxLength = CLAN_NAME_MAX;
    this.nameInput.placeholder = 'НОЧНОЙ ПРОТОКОЛ';
    rowName.appendChild(this.inputEl(this.nameInput));

    const rowTag = this.labeled('ТЕГ (2–5)');
    this.tagInput = document.createElement('input');
    this.tagInput.type = 'text';
    this.tagInput.maxLength = CLAN_TAG_MAX;
    this.tagInput.placeholder = 'VBR';
    this.tagInput.addEventListener('input', () => {
      this.tagInput.value = this.tagInput.value.toUpperCase().replace(/[^A-Z0-9А-ЯЁ]/g, '');
    });
    rowTag.appendChild(this.inputEl(this.tagInput));

    const emblemRow = document.createElement('div');
    emblemRow.style.cssText = 'display:flex;gap:8px;margin-top:12px';

    emblemRow.appendChild(
      this.smallButton('ЭМБЛЕМА', () => {
        this.emblem = randomEmblem((Math.random() * 0xffffffff) >>> 0);
        this.draw();
      }),
    );

    emblemRow.appendChild(
      this.smallButton('ОТТЕНОК', () => {
        this.emblem = { ...this.emblem, hue: (this.emblem.hue + 27) % 360 };
        this.draw();
      }),
    );

    emblemRow.appendChild(
      this.smallButton('ПОВОРОТ', () => {
        this.emblem = { ...this.emblem, rotation: (this.emblem.rotation + 15) % 360 };
        this.draw();
      }),
    );

    this.note = document.createElement('div');
    this.note.style.cssText =
      'margin-top:14px;color:rgba(191,239,245,0.45);font:10px/1.5 ui-monospace,monospace';

    const create = document.createElement('button');
    create.textContent = 'СОЗДАТЬ КЛАН';
    create.style.cssText = [
      'width:100%', 'margin-top:14px', 'padding:13px', 'border-radius:9px',
      'background:transparent', 'border:1.5px solid rgba(0,243,255,0.8)',
      'color:#00F3FF', 'font:700 12px/1 ui-monospace,monospace',
      'letter-spacing:0.16em', 'cursor:pointer',
    ].join(';');
    create.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const err = this.system.create(this.nameInput.value, this.tagInput.value, this.emblem);
      if (err.length > 0) {
        this.note.textContent = err;
        return;
      }
      this.onCreate();
    });

    wrap.appendChild(preview);
    wrap.appendChild(rowName);
    wrap.appendChild(rowTag);
    wrap.appendChild(emblemRow);
    wrap.appendChild(this.note);
    wrap.appendChild(create);
    return wrap;
  }

  private labeled(text: string): HTMLDivElement {
    const el = document.createElement('div');
    el.style.cssText = 'margin-top:12px';

    const cap = document.createElement('div');
    cap.textContent = text;
    cap.style.cssText =
      'margin-bottom:6px;color:rgba(191,239,245,0.55);font:9px/1 ui-monospace,monospace;letter-spacing:0.16em';

    el.appendChild(cap);
    return el;
  }

  private inputEl(input: HTMLInputElement): HTMLInputElement {
    input.style.cssText = [
      'width:100%', 'box-sizing:border-box', 'padding:10px 12px', 'border-radius:8px',
      'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.3)',
      'color:#BFEFF5', 'font:12px/1.2 ui-monospace,monospace', 'outline:none',
      'letter-spacing:0.06em',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    return input;
  }

  private smallButton(label: string, onTap: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'flex:1', 'padding:10px 6px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.35)', 'color:rgba(191,239,245,0.8)',
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });
    return b;
  }

  private draw(): void {
    drawEmblem(this.canvas, this.emblem, 132);
  }
}
