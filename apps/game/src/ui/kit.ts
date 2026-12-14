/**
 * Единый набор компонентов интерфейса. Все экраны собираются из этих
 * функций, поэтому стиль меняется в одном месте, а не в двадцати.
 */

export interface BtnOpts {
  primary?: boolean;
  danger?: boolean;
  /** Цвет акцента в CSS, если нужен нестандартный (например, золото админки). */
  accent?: string;
  width?: string;
}

export function btn(label: string, onTap: () => void, opts?: BtnOpts): HTMLButtonElement {
  const primary = opts?.primary === true;
  const danger = opts?.danger === true;
  const accent = opts?.accent ?? (danger ? 'rgba(255,0,85,0.75)' : 'rgba(0,243,255,0.8)');
  const color = danger ? '#FF0055' : primary ? '#00F3FF' : 'rgba(191,239,245,0.78)';

  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = [
    `width:${opts?.width ?? 'auto'}`,
    'min-width:0',
    `padding:${primary ? '14px 16px' : '11px 14px'}`,
    'border-radius:10px',
    'background:transparent',
    `border:1.5px solid ${primary ? accent : 'rgba(0,243,255,0.28)'}`,
    `color:${primary ? color : 'rgba(191,239,245,0.75)'}`,
    `font:700 ${primary ? 14 : 11}px/1 ui-monospace,monospace`,
    'letter-spacing:0.14em',
    `box-shadow:${primary ? `0 0 22px ${accent.replace('0.8', '0.28')} inset` : 'none'}`,
    'cursor:pointer',
    'pointer-events:auto',
    'transition:transform 90ms ease, border-color 120ms ease',
    'box-sizing:border-box',
  ].join(';');

  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    b.style.transform = 'scale(0.97)';
  });
  b.addEventListener('pointerup', () => {
    b.style.transform = 'scale(1)';
  });
  b.addEventListener('pointerleave', () => {
    b.style.transform = 'scale(1)';
  });
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onTap();
  });

  return b;
}

export function cardEl(title?: string): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    'padding:12px',
    'margin-bottom:9px',
    'border-radius:10px',
    'border:1px solid rgba(0,243,255,0.16)',
    'background:rgba(0,0,0,0.42)',
    'box-sizing:border-box',
  ].join(';');

  if (title !== undefined) {
    const head = document.createElement('div');
    head.textContent = title;
    head.style.cssText =
      'margin-bottom:8px;color:#00F3FF;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.1em';
    el.appendChild(head);
  }

  return el;
}

export function sectionTitle(text: string): HTMLDivElement {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = [
    'margin:14px 0 8px',
    'color:rgba(0,243,255,0.7)',
    'font:700 9px/1 ui-monospace,monospace',
    'letter-spacing:0.24em',
  ].join(';');
  return el;
}

export function rowEl(label: string): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    'display:flex', 'align-items:center', 'justify-content:space-between',
    'gap:10px', 'padding:9px 0',
    'border-bottom:1px solid rgba(0,243,255,0.07)',
    'font:11px/1.35 ui-monospace,monospace',
  ].join(';');

  const cap = document.createElement('div');
  cap.textContent = label;
  cap.style.cssText = 'color:rgba(191,239,245,0.62);flex:1;min-width:0';
  el.appendChild(cap);

  return el;
}

export function sliderRow(
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  fmt: (v: number) => string,
  onInput: (v: number) => void,
): HTMLDivElement {
  const row = rowEl(label);
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;align-items:center;gap:8px;flex:1.3';

  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.style.cssText = 'flex:1;accent-color:#00F3FF;height:20px';

  const val = document.createElement('div');
  val.textContent = fmt(value);
  val.style.cssText = 'min-width:46px;text-align:right;color:#00F3FF;font:10px/1 ui-monospace,monospace';

  input.addEventListener('pointerdown', (e) => e.stopPropagation());
  input.addEventListener('input', () => {
    const v = Number(input.value);
    val.textContent = fmt(v);
    onInput(v);
  });

  wrap.appendChild(input);
  wrap.appendChild(val);
  row.appendChild(wrap);
  return row;
}

export function toggleRow(label: string, value: boolean, onFlip: () => void): HTMLDivElement {
  const row = rowEl(label);

  const b = document.createElement('button');
  b.textContent = value ? 'ВКЛ' : 'ВЫКЛ';
  b.style.cssText = [
    'min-width:62px', 'padding:7px 10px', 'border-radius:7px', 'cursor:pointer',
    'background:transparent',
    `border:1px solid ${value ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.2)'}`,
    `color:${value ? '#00F3FF' : 'rgba(191,239,245,0.55)'}`,
    'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
  ].join(';');
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onFlip();
  });

  row.appendChild(b);
  return row;
}

export function segmentedRow(
  label: string,
  options: Array<{ id: string; label: string }>,
  value: string,
  onPick: (id: string) => void,
): HTMLDivElement {
  const row = rowEl(label);
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end';

  for (const opt of options) {
    const active = opt.id === value;
    const b = document.createElement('button');
    b.textContent = opt.label;
    b.style.cssText = [
      'padding:7px 10px', 'border-radius:6px', 'cursor:pointer',
      'background:transparent',
      `border:1px solid ${active ? 'rgba(0,243,255,0.8)' : 'rgba(0,243,255,0.2)'}`,
      `color:${active ? '#00F3FF' : 'rgba(191,239,245,0.55)'}`,
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.08em',
    ].join(';');
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onPick(opt.id);
    });
    wrap.appendChild(b);
  }

  row.appendChild(wrap);
  return row;
}

/** Корень полноэкранной панели с шапкой и прокручиваемым телом. */
export interface ScreenShell {
  root: HTMLDivElement;
  body: HTMLDivElement;
}

export function screenShell(title: string, onBack: () => void, right?: string): ScreenShell {
  const root = document.createElement('div');
  root.style.cssText = [
    'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
    'background:rgba(4,6,10,0.985)', 'z-index:9991',
    'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
  ].join(';');

  const head = document.createElement('div');
  head.style.cssText = [
    'display:flex', 'align-items:center', 'gap:11px',
    'padding:calc(12px + env(safe-area-inset-top)) 15px 11px',
    'border-bottom:1px solid rgba(0,243,255,0.16)',
  ].join(';');

  const back = document.createElement('button');
  back.textContent = 'НАЗАД';
  back.style.cssText = [
    'padding:8px 13px', 'border-radius:8px', 'background:transparent',
    'border:1px solid rgba(0,243,255,0.42)', 'color:#00F3FF',
    'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
  ].join(';');
  back.addEventListener('click', (e) => {
    e.stopPropagation();
    onBack();
  });

  const caption = document.createElement('div');
  caption.textContent = title;
  caption.style.cssText = 'font:700 12px/1 ui-monospace,monospace;letter-spacing:0.2em';

  head.appendChild(back);
  head.appendChild(caption);

  if (right !== undefined) {
    const r = document.createElement('div');
    r.textContent = right;
    r.style.cssText =
      'margin-left:auto;color:rgba(191,239,245,0.35);font:9px/1 ui-monospace,monospace;letter-spacing:0.1em';
    head.appendChild(r);
  }

  const body = document.createElement('div');
  body.style.cssText = [
    'flex:1', 'overflow-y:auto',
    'padding:14px 15px calc(24px + env(safe-area-inset-bottom))',
    '-webkit-overflow-scrolling:touch',
  ].join(';');

  root.appendChild(head);
  root.appendChild(body);

  return { root, body };
}

/** Числовое поле ввода для админки и настроек. */
export function numField(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  onChange: (v: number) => void,
): HTMLDivElement {
  const row = rowEl(label);

  const input = document.createElement('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.style.cssText = [
    'width:88px', 'padding:6px 8px', 'border-radius:6px',
    'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.28)',
    'color:#00F3FF', 'font:11px/1.2 ui-monospace,monospace',
    'outline:none', 'text-align:right',
  ].join(';');

  input.addEventListener('pointerdown', (e) => e.stopPropagation());
  input.addEventListener('change', () => {
    const raw = Number(input.value);
    const v = Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : value;
    input.value = String(v);
    onChange(v);
  });

  row.appendChild(input);
  return row;
}
