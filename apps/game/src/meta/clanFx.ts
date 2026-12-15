import type { ClanData } from '../clan/ClanTypes';
import { equippedHue, perkById } from '../clan/ClanPerks';
import { normalizeEmblem } from '../clan/EmblemCanvas';
import { hueToRgb } from './looks';

/**
 * Визуальные эффекты клана: оттенок по надетым возможностям, цвет
 * контура и CSS-строки для шапки. Все значения считаются из данных
 * клана, поэтому смена возможности сразу меняет оформление.
 */
export function clanHue(data: ClanData | null): number {
  if (data === null) return 186;

  const emblem = normalizeEmblem(data.emblem);
  const perkHue = equippedHue(data.equipped, emblem.hue);

  return (perkHue + emblem.hue) % 360;
}

export function clanColorHex(data: ClanData | null): number {
  return hueToRgb(clanHue(data));
}

/** CSS-цвет с прозрачностью: alpha 0…1. */
export function clanColorCss(data: ClanData | null, alpha = 1): string {
  const hex = clanColorHex(data);
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const a = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;

  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

/** Ореол из надетой возможности категории aura. */
export function clanAuraId(data: ClanData | null): string {
  if (data === null) return 'none';

  const id = data.equipped['aura'];
  if (id === undefined) return 'none';

  const p = perkById(id);
  if (p === null) return 'none';

  if (p.tier === 1) return 'ring';
  if (p.tier === 2) return 'corona';
  return 'eclipse';
}

/** Значок из надетой возможности категории badge. */
export function clanBadgeId(data: ClanData | null): string {
  if (data === null) return 'none';

  const id = data.equipped['badge'];
  if (id === undefined) return 'none';

  const p = perkById(id);
  if (p === null) return 'none';

  if (p.tier === 1) return 'chevron';
  if (p.tier === 2) return 'star';
  return 'eternal';
}

/** Рамочный стиль для карточки клана. */
export function clanFrameStyle(data: ClanData | null): string {
  const css = clanColorCss(data, 0.55);

  if (data === null) return `1px solid ${css}`;

  const id = data.equipped['frame'];
  if (id === undefined) return `1px solid ${css}`;

  const p = perkById(id);
  if (p === null) return `1px solid ${css}`;

  if (p.tier === 1) return `1px solid ${css}`;
  if (p.tier === 2) return `1.5px double ${css}`;
  return `2px solid ${clanColorCss(data, 0.85)}`;
}

/** Короткая сводка: что надето и каким цветом светится. */
export function clanFxSummary(data: ClanData | null): string {
  if (data === null) return 'клан не выбран';

  const count = Object.keys(data.equipped).length;
  const hue = Math.round(clanHue(data));

  return `эффектов ${count}  ·  оттенок ${hue}°`;
}
