import { drawEmblem } from '../clan/EmblemCanvas';
import { equippedHue } from '../clan/ClanPerks';
import type { ClanData } from '../clan/ClanTypes';

const W = 300;
const H = 176;

function hsl(hue: number, sat: number, light: number, alpha = 1): string {
  return `hsla(${hue}, ${sat}%, ${light}%, ${alpha})`;
}

/**
 * Пьедестал клана: эмблема висит как флаг, за ней расходятся лучи,
 * снизу — постамент с отражением и баннер в цвет надетой ступени.
 */
export class ClanPedestal {
  private readonly canvas: HTMLCanvasElement;

  constructor(host: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = [
      `width:${W}px`, `height:${H}px`, 'display:block', 'margin:0 auto 6px',
      'pointer-events:none', 'max-width:100%',
    ].join(';');
    host.appendChild(this.canvas);
  }

  render(data: ClanData): void {
    const ctx = this.canvas.getContext('2d');
    if (ctx === null) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.floor(W * dpr);
    const py = Math.floor(H * dpr);
    if (this.canvas.width !== px || this.canvas.height !== py) {
      this.canvas.width = px;
      this.canvas.height = py;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const frameHue = equippedHue(data.equipped, 'frame');
    const bannerHue = equippedHue(data.equipped, 'banner');
    const themeHue = equippedHue(data.equipped, 'theme');

    const mainHue = frameHue >= 0 ? frameHue : data.emblem.hue;
    const cx = W / 2;
    const cy = 78;

    // Лучи за эмблемой
    const rays = 18;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const len = i % 2 === 0 ? 74 : 52;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.strokeStyle = hsl(mainHue, 100, 62, 0.12);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Ореол
    const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 70);
    halo.addColorStop(0, hsl(mainHue, 100, 60, 0.22));
    halo.addColorStop(1, hsl(mainHue, 100, 60, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 80, cy - 80, 160, 160);

    // Эмблема с перекраской по надетой рамке
    const emblem = frameHue >= 0 ? { ...data.emblem, hue: frameHue } : data.emblem;
    const size = 96;
    const emblemCanvas = document.createElement('canvas');
    drawEmblem(emblemCanvas, emblem, size);
    ctx.drawImage(emblemCanvas, cx - size / 2, cy - size / 2, size, size);

    // Постамент
    const baseY = cy + 56;
    ctx.beginPath();
    ctx.moveTo(cx - 56, baseY);
    ctx.lineTo(cx + 56, baseY);
    ctx.lineTo(cx + 40, baseY + 16);
    ctx.lineTo(cx - 40, baseY + 16);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,10,14,0.75)';
    ctx.fill();
    ctx.strokeStyle = hsl(mainHue, 100, 62, 0.6);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Отражение под постаментом
    const refl = ctx.createLinearGradient(0, baseY + 16, 0, baseY + 46);
    refl.addColorStop(0, hsl(mainHue, 100, 62, 0.18));
    refl.addColorStop(1, hsl(mainHue, 100, 62, 0));
    ctx.fillStyle = refl;
    ctx.fillRect(cx - 46, baseY + 16, 92, 30);

    // Баннер
    if (bannerHue >= 0) {
      const grad = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0);
      grad.addColorStop(0, hsl(bannerHue, 100, 60, 0));
      grad.addColorStop(0.5, hsl(bannerHue, 100, 62, 0.85));
      grad.addColorStop(1, hsl(bannerHue, 100, 60, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 90, baseY + 22, 180, 2.5);
    }

    // Тег под баннером
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const tagHue = equippedHue(data.equipped, 'tag');
    ctx.fillStyle = tagHue >= 0 ? hsl(tagHue, 100, 66) : hsl(mainHue, 100, 66, 0.8);
    ctx.shadowColor = tagHue >= 0 ? hsl(tagHue, 100, 62, 0.8) : 'transparent';
    ctx.shadowBlur = tagHue >= 0 ? 12 : 0;
    ctx.fillText(`«${data.name}»  [${data.tag}]`, cx, baseY + 30);
    ctx.shadowBlur = 0;

    // Уровень
    ctx.font = '700 9px ui-monospace, monospace';
    ctx.fillStyle = themeHue >= 0 ? hsl(themeHue, 100, 60, 0.85) : 'rgba(191,239,245,0.45)';
    ctx.fillText(
      `УРОВЕНЬ ${data.level}  ·  CP ${data.cp}  ·  ВОЗМОЖНОСТИ ${data.perks.length}/100`,
      cx,
      baseY + 46,
    );
  }
}
