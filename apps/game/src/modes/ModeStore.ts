const KEY = 'vb.modes.v1';

export interface ModeRecord {
  mode: number;
  difficulty: number;
  bestScore: number;
  bestSector: number;
  bestDepth: number;
  wins: number;
  runs: number;
}

function keyOf(mode: number, diff: number): string {
  return `${mode}:${diff}`;
}

/** Личные рекорды по каждой паре «режим + сложность». */
export class ModeStore {
  private data: Record<string, ModeRecord> = {};

  constructor() {
    this.data = this.load();
  }

  private load(): Record<string, ModeRecord> {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return {};
      const parsed = JSON.parse(raw) as Record<string, ModeRecord>;
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим
    }
  }

  get(mode: number, diff: number): ModeRecord {
    const found = this.data[keyOf(mode, diff)];
    if (found !== undefined) return found;

    return {
      mode,
      difficulty: diff,
      bestScore: 0,
      bestSector: 0,
      bestDepth: 0,
      wins: 0,
      runs: 0,
    };
  }

  record(
    mode: number,
    diff: number,
    score: number,
    sector: number,
    depth: number,
    win: boolean,
  ): ModeRecord {
    const cur = this.get(mode, diff);

    const next: ModeRecord = {
      mode,
      difficulty: diff,
      bestScore: Math.max(cur.bestScore, score),
      bestSector: Math.max(cur.bestSector, sector),
      bestDepth: Math.max(cur.bestDepth, depth),
      wins: cur.wins + (win ? 1 : 0),
      runs: cur.runs + 1,
    };

    this.data[keyOf(mode, diff)] = next;
    this.persist();
    return next;
  }
}
