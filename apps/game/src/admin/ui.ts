/** Мелкие DOM-строители для админки: одинаковый вид на всех вкладках. */

export function panel(title: string): HTMLDivElement {
  const el = document.createElement('div');
  el.textContent = title;
  el.style.cssText = [
    'margin:16px 0 7px', 'color:rgba(0,243,255,0.75)',
    'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
  ].join(';');
  return el;
}

export function card(): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    'padding:10px 12px', 'margin-bottom:8px', 'border-radius:8px',
    'border:1px solid rgba(0,243,255,0.16)', 'background:rgba(0,0,0,0.4)',
  ].join(';');
  return el;
}

export function title(text: string, color = '#00F3FF'): HTMLDivElement {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = `color:${color};font:700 11px/1.3 ui-monospace,monospace;letter-spacing:0.08em`;
  return el;
}

export function row(label: string): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText = [
    'display:flex', 'align-items:center', 'justify-content:space-between',
    'gap:10px', 'margin-top:7px',
    'font:10px/1.3 ui-monospace,monospace',
  ].join(';');

  const cap = document.createElement('div');
  cap.textContent = label;
  cap.style.cssText = 'color:rgba(191,239,245,0.6);flex:1;min-width:0';
  el.appendChild(cap);

  return el;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function numberField(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  onChange: (v: number) => void,
): HTMLDivElement {
  const el = row(label);

  const input = document.createElement('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.style.cssText = [
    'width:86px', 'padding:6px 8px', 'border-radius:6px',
    'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.3)',
    'color:#00F3FF', 'font:11px/1.2 ui-monospace,monospace',
    'outline:none', 'text-align:right',
  ].join(';');

  input.addEventListener('pointerdown', (e) => e.stopPropagation());
  input.addEventListener('change', () => {
    const raw = Number(input.value);
    const v = Number.isFinite(raw) ? clamp(raw, min, max) : value;
    input.value = String(v);
    onChange(v);
  });

  el.appendChild(input);
  return el;
}

export function textField(
  label: string,
  value: string,
  maxLen: number,
  onChange: (v: string) => void,
): HTMLDivElement {
  const el = row(label);

  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = maxLen;
  input.value = value;
  input.style.cssText = [
    'flex:1', 'min-width:0', 'max-width:58%', 'padding:6px 8px', 'border-radius:6px',
    'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.3)',
    'color:#BFEFF5', 'font:10px/1.2 ui-monospace,monospace', 'outline:none',
  ].join(';');

  input.addEventListener('pointerdown', (e) => e.stopPropagation());
  input.addEventListener('change', () => onChange(input.value.slice(0, maxLen)));

  el.appendChild(input);
  return el;
}

export function toggleField(
  label: string,
  value: boolean,
  onChange: (v: boolean) => void,
): HTMLDivElement {
  const el = row(label);

  const b = document.createElement('button');
  b.textContent = value ? 'ВКЛ' : 'ВЫКЛ';
  b.style.cssText = [
    'min-width:62px', 'padding:7px 10px', 'border-radius:6px', 'cursor:pointer',
    'background:transparent',
    `border:1px solid ${value ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.22)'}`,
    `color:${value ? '#00F3FF' : 'rgba(191,239,245,0.55)'}`,
    'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
  ].join(';');

  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    onChange(!value);
  });

  el.appendChild(b);
  return el;
}

export function actionButton(
  label: string,
  onTap: () => void,
  primary = false,
): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = [
    'width:100%', 'margin-top:9px', 'padding:11px', 'border-radius:8px',
    'background:transparent',
    `border:1px solid ${primary ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.25)'}`,
    `color:${primary ? '#00F3FF' : 'rgba(191,239,245,0.72)'}`,
    'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
  ].join(';');
  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    onTap();
  });
  return b;
}
