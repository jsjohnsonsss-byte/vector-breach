import type { AccountService } from '../account/AccountService';
import { t } from '../ui/i18n';

/** Аккаунт: ник, роль, ID, сводка. Ник уходит в рейтинг. */
export class AccountScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly service: AccountService;
  private readonly onBack: () => void;
  private readonly onRenamed: () => void;

  constructor(
    host: HTMLElement,
    service: AccountService,
    onBack: () => void,
    onRenamed: () => void,
  ) {
    this.service = service;
    this.onBack = onBack;
    this.onRenamed = onRenamed;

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
    caption.textContent = t('account');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:16px 16px calc(24px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    if (visible) this.render();
    this.root.style.display = visible ? 'flex' : 'none';
  }

  private render(): void {
    this.body.textContent = '';
    const p = this.service.profile;

    if (p === null) {
      const wait = document.createElement('div');
      wait.textContent = 'загрузка аккаунта…';
      wait.style.cssText = 'color:rgba(191,239,245,0.5);font:11px/1.5 ui-monospace,monospace';
      this.body.appendChild(wait);
      return;
    }

    this.row(t('accountId'), p.id.toUpperCase());
    this.row(t('role'), this.service.isDev ? t('roleDev') : t('rolePlayer'));
    this.row(t('created'), new Date(p.createdAt).toLocaleDateString('ru-RU'));
    this.row(t('runs'), String(p.runs));
    this.row(t('record'), String(p.bestScore));
    this.row(t('sector'), String(p.bestSector));

    this.section(t('nickname'));

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 16;
    input.value = p.nickname;
    input.placeholder = t('nicknameHint');
    input.style.cssText = [
      'width:100%', 'box-sizing:border-box', 'padding:10px 12px',
      'border-radius:8px', 'background:rgba(0,10,14,0.9)',
      'border:1px solid rgba(0,243,255,0.3)', 'color:#BFEFF5',
      'font:12px/1.2 ui-monospace,monospace', 'outline:none',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.body.appendChild(input);

    const note = document.createElement('div');
    note.style.cssText =
      'margin-top:8px;color:rgba(191,239,245,0.4);font:9px/1.5 ui-monospace,monospace';

    const save = document.createElement('button');
    save.textContent = t('save');
    save.style.cssText = [
      'width:100%', 'margin-top:10px', 'padding:12px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(0,243,255,0.8)',
      'color:#00F3FF', 'font:700 11px/1 ui-monospace,monospace',
      'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    save.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      void this.service.rename(input.value).then((next) => {
        input.value = next.nickname;
        note.textContent = `сохранено · ${next.nickname}`;
        this.onRenamed();
      });
    });

    this.body.appendChild(save);
    this.body.appendChild(note);
  }

  private section(title: string): void {
    const el = document.createElement('div');
    el.textContent = title;
    el.style.cssText = [
      'margin:20px 0 8px', 'color:rgba(0,243,255,0.75)',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
    ].join(';');
    this.body.appendChild(el);
  }

  private row(label: string, value: string): void {
    const el = document.createElement('div');
    el.style.cssText = [
      'display:flex', 'justify-content:space-between', 'gap:12px',
      'padding:9px 0', 'border-bottom:1px solid rgba(0,243,255,0.07)',
      'font:11px/1.4 ui-monospace,monospace',
    ].join(';');

    const l = document.createElement('span');
    l.textContent = label;
    l.style.color = 'rgba(191,239,245,0.6)';

    const v = document.createElement('span');
    v.textContent = value;
    v.style.color = '#00F3FF';
    v.style.textAlign = 'right';

    el.appendChild(l);
    el.appendChild(v);
    this.body.appendChild(el);
  }
}
