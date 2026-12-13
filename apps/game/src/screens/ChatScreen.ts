import type { ChatStub } from '../chat/ChatStub';
import { t } from '../ui/i18n';

const MAX_LEN = 200;

/** Чат: векторные пузыри, автоскролл, поле ввода над клавиатурой. */
export class ChatScreen {
  private readonly root: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly input: HTMLInputElement;
  private readonly sendBtn: HTMLButtonElement;
  private readonly chat: ChatStub;
  private renderedTo = 0;

  constructor(host: HTMLElement, chat: ChatStub, onBack: () => void) {
    this.chat = chat;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(5,5,8,0.97)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'pointer-events:auto',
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
    caption.textContent = t('chat');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em;color:#00F3FF';

    const kind = document.createElement('div');
    kind.textContent = 'ЛОКАЛЬНЫЙ';
    kind.style.cssText =
      'margin-left:auto;color:rgba(191,239,245,0.35);font:9px/1 ui-monospace,monospace;letter-spacing:0.12em';

    head.appendChild(back);
    head.appendChild(caption);
    head.appendChild(kind);

    this.list = document.createElement('div');
    this.list.style.cssText = [
      'flex:1', 'overflow-y:auto', 'padding:12px 14px',
      '-webkit-overflow-scrolling:touch',
      'display:flex', 'flex-direction:column', 'gap:8px',
    ].join(';');

    const bar = document.createElement('div');
    bar.style.cssText = [
      'display:flex', 'gap:8px', 'padding:10px 12px',
      'padding-bottom:calc(10px + env(safe-area-inset-bottom))',
      'border-top:1px solid rgba(0,243,255,0.15)',
      'background:rgba(0,0,0,0.5)',
    ].join(';');

    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.maxLength = MAX_LEN;
    this.input.placeholder = t('chatPlaceholder');
    this.input.style.cssText = [
      'flex:1', 'min-width:0', 'padding:10px 12px', 'border-radius:8px',
      'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.3)',
      'color:#BFEFF5', 'font:12px/1.2 ui-monospace,monospace', 'outline:none',
    ].join(';');
    this.input.addEventListener('pointerdown', (e) => e.stopPropagation());

    this.sendBtn = document.createElement('button');
    this.sendBtn.textContent = t('send');
    this.sendBtn.style.cssText = [
      'min-width:64px', 'padding:10px 12px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(0,243,255,0.6)',
      'color:#00F3FF', 'font:700 11px/1 ui-monospace,monospace',
      'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    this.sendBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.send();
    });

    bar.appendChild(this.input);
    bar.appendChild(this.sendBtn);

    this.root.appendChild(head);
    this.root.appendChild(this.list);
    this.root.appendChild(bar);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    if (visible) {
      this.root.style.display = 'flex';
      this.render();
      this.scrollDown();
    } else {
      this.root.style.display = 'none';
      this.input.blur();
    }
  }

  /** Вызывается каждый кадр, пока экран открыт: дорисовка новых сообщений. */
  tick(dtMs: number): void {
    if (this.root.style.display === 'none') return;

    const arrived = this.chat.tick(dtMs);
    if (arrived || this.chat.store.lastId() !== this.renderedTo) {
      this.render();
      this.scrollDown();
    }
  }

  private send(): void {
    const text = this.input.value.trim();
    if (text.length === 0) return;

    this.chat.send(text.slice(0, MAX_LEN));
    this.input.value = '';
    this.render();
    this.scrollDown();
  }

  private render(): void {
    if (this.chat.store.lastId() === this.renderedTo && this.list.childElementCount > 0) {
      return;
    }

    this.list.textContent = '';

    for (const m of this.chat.store.messages) {
      this.list.appendChild(this.bubble(m.author, m.title, m.text, m.own, m.system));
    }

    this.renderedTo = this.chat.store.lastId();
  }

  private bubble(
    author: string,
    title: string,
    text: string,
    own: boolean,
    system: boolean,
  ): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.style.cssText = [
      'display:flex', 'flex-direction:column',
      own ? 'align-items:flex-end' : 'align-items:flex-start',
    ].join(';');

    const head = document.createElement('div');
    head.textContent = system ? 'СИСТЕМА' : title ? `${author} · ${title}` : author;
    head.style.cssText = [
      'margin-bottom:3px', 'font:9px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
      `color:${system ? 'rgba(255,179,0,0.7)' : own ? 'rgba(0,243,255,0.7)' : 'rgba(255,0,85,0.65)'}`,
    ].join(';');

    const body = document.createElement('div');
    body.textContent = text;
    body.style.cssText = [
      'max-width:82%', 'padding:9px 12px', 'box-sizing:border-box',
      'border-radius:11px', 'font:11px/1.45 ui-monospace,monospace',
      own
        ? 'border-bottom-right-radius:3px;background:rgba(0,60,72,0.55);border:1px solid rgba(0,243,255,0.45);color:#DFFBFF'
        : system
          ? 'background:rgba(40,30,0,0.5);border:1px solid rgba(255,179,0,0.35);color:rgba(255,220,150,0.9)'
          : 'border-bottom-left-radius:3px;background:rgba(40,0,14,0.45);border:1px solid rgba(255,0,85,0.35);color:#FFE1EA',
      'word-break:break-word',
    ].join(';');

    wrap.appendChild(head);
    wrap.appendChild(body);
    return wrap;
  }

  private scrollDown(): void {
    this.list.scrollTop = this.list.scrollHeight;
  }
  }
