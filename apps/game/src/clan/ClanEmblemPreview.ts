import type { ClanEmblem } from './ClanTypes';
import { EmblemCanvas } from './EmblemCanvas';

export {
  EMBLEM_SHAPES,
  EMBLEM_PATTERNS,
  EMBLEM_SHAPE_NAMES,
  EMBLEM_PATTERN_NAMES,
  normalizeEmblem,
  defaultEmblem,
  drawEmblem,
} from './EmblemCanvas';

/** Полная эмблема: тип-синоним, чтобы студия и пьедестал не зависели от деталей. */
export type EmblemNormalized = ClanEmblem;

/** Предпросмотр эмблемы: тонкая обёртка над EmblemCanvas. */
export class ClanEmblemPreview {
  private readonly canvas: EmblemCanvas;

  constructor(host: HTMLElement, size: number) {
    this.canvas = new EmblemCanvas(host, size);
  }

  setEmblem(e: Partial<ClanEmblem> | null | undefined): void {
    this.canvas.setEmblem(e);
  }

  setVisible(visible: boolean): void {
    this.canvas.setVisible(visible);
  }
}
