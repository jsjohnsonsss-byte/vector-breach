/**
 * Наборы эмоций для чата. Тир совпадает со ступенью клановой
 * возможности категории «эмоции»: 0 — базовый набор, 1…10 — открытые.
 */
export interface EmoteSet {
  tier: number;
  name: string;
  glyphs: string[];
}

export const EMOTE_SETS: EmoteSet[] = [
  { tier: 0, name: 'БАЗОВЫЕ', glyphs: ['▲', '●', '◆', '■', '✕', '✓'] },
  { tier: 1, name: 'ГЛИФЫ', glyphs: ['◢', '◣', '◤', '◥', '▚', '▞'] },
  { tier: 2, name: 'РУНЫ', glyphs: ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ'] },
  { tier: 3, name: 'СИМВОЛЫ', glyphs: ['✳', '✴', '✶', '✷', '✸', '✹'] },
  { tier: 4, name: 'СТРЕЛКИ', glyphs: ['⇧', '⇩', '⇦', '⇨', '⇅', '⇄'] },
  { tier: 5, name: 'МАТЕМАТИКА', glyphs: ['∑', '∏', '∫', '√', '∞', '≈'] },
  { tier: 6, name: 'КАРТЫ', glyphs: ['♠', '♥', '♦', '♣', '★', '☆'] },
  { tier: 7, name: 'ФИГУРЫ', glyphs: ['◯', '◍', '◎', '⬢', '⬣', '⬟'] },
  { tier: 8, name: 'ЭНЕРГИЯ', glyphs: ['⚡', '☢', '☣', '⚠', '✺', '✵'] },
  { tier: 9, name: 'КОД', glyphs: ['{', '}', '<', '>', '/', '\\'] },
  { tier: 10, name: 'ПРОТОКОЛ', glyphs: ['⏣', '⌬', '⍟', '⎔', '⌘', '⌬'] },
];

export function emoteSetFor(tier: number): EmoteSet {
  for (const s of EMOTE_SETS) if (s.tier === tier) return s;
  return EMOTE_SETS[0];
}

export function maxEmoteTier(): number {
  return EMOTE_SETS.length - 1;
}
