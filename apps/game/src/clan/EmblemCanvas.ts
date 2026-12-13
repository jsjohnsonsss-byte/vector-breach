import type { ClanEmblem } from './ClanTypes';

/**
 * Эмблема клана рисуется кодом из сида: кольца, лучи и центральная
 * фигура. Никаких картинок — как и весь визуал игры.
 */
export function drawEmblem(
  canvas: HTMLCanvasElement,
  emblem: ClanEmblem,
  size: number,
): void {
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.floor(size * dpr);
  if (canvas.width !== px) {
    canvas.width = px;
    canvas.height = px;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const base = size * 0.36;
  const hue = ((emblem.hue % 360) + 360) % 360;
  const main = `hsl(${hue}, 100%, 62%)`;
  const dim = `hsla(${hue}, 100%, 62%, 0.28)`;
  const rot = (emblem.rotation * Math.PI) / 180;

  // Кольца.
  for (let r = 0; r < emblem.rings; r++) {
    const radius = base * (1 - r * 0.16);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = r === 0 ? main : dim;
    ctx.lineWidth = r === 0 ? 1.8 : 1;
    ctx.stroke();
  }

  // Лучи.
  const spikes = Math.max(3, Math.round(emblem.spikes));
  for (let i = 0; i < spikes; i++) {
    const a = rot + (Math.PI * 2 * i) / spikes;
    const inner = base * 0.42;
    const outer = base * 0.98;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.strokeStyle = dim;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Центральная фигура: многоугольник по числу лучей.
  const sides = Math.min(8, Math.max(3, spikes - 1));
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = -Math.PI / 2 + rot + (Math.PI * 2 * i) / sides;
    const r = base * 0.44;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#0a0c12';
  ctx.fill();
  ctx.strokeStyle = main;
  ctx.lineWidth = 2;
  ctx.shadowColor = main;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

/** Случайная эмблема из сида — для кнопки «перегенерировать». */
export function randomEmblem(seed: number): ClanEmblem {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  const next = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  return {
    seed: seed >>> 0,
    hue: Math.floor(next() * 360),
    rings: 2 + Math.floor(next() * 4),
    spikes: 3 + Math.floor(next() * 7),
    rotation: Math.floor(next() * 360),
  };
}
