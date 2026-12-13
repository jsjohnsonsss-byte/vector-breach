import { verifyReplay, type RunReplay } from '@vb/sim';
import type { ApiClient, LeaderboardEntry, SubmitPayload, SubmitResult } from '../net/ApiClient';

export interface SubmitOutcome {
  result: SubmitResult;
  verifyMs: number;
  verifyReason: string;
}

/** Эталонные ориентиры: не игроки, помечены в интерфейсе. */
const REF_SLOTS: Array<{ nickname: string; score: number; sector: number }> = [
  { nickname: 'ЭТАЛОН I', score: 820, sector: 3 },
  { nickname: 'ЭТАЛОН II', score: 2350, sector: 5 },
  { nickname: 'ЭТАЛОН III', score: 5100, sector: 7 },
];

/**
 * Рейтинг и отправка забега. Перед отправкой лог прогоняется локальным
 * валидатором: непроверенный результат попадает в таблицу с пометкой,
 * а не молча считается честным.
 */
export class LeaderboardService {
  constructor(private readonly api: ApiClient) {}

  async fetch(seed: number): Promise<LeaderboardEntry[]> {
    const list = await this.api.getLeaderboard(seed);

    if (list.length < REF_SLOTS.length) {
      const refs: LeaderboardEntry[] = [];
      for (let i = 0; i < REF_SLOTS.length; i++) {
        const r = REF_SLOTS[i];
        refs.push({
          id: `ref-${i}`,
          nickname: r.nickname,
          score: r.score,
          sector: r.sector,
          at: 0,
          verified: true,
          ref: true,
        });
      }

      const merged = list.concat(refs);
      merged.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.sector !== a.sector) return b.sector - a.sector;
        return a.at - b.at;
      });
      return merged;
    }

    return list;
  }

  /** Отправка с локальной проверкой реплея. */
  async submit(replay: RunReplay | null, seed: number, fallback: SubmitPayload): Promise<SubmitOutcome> {
    let verified = false;
    let verifyMs = 0;
    let verifyReason = 'реплей не записан';

    if (replay !== null) {
      const v = verifyReplay(replay);
      verified = v.ok;
      verifyMs = v.ms;
      verifyReason = v.reason;
    }

    const payload: SubmitPayload = verified && replay !== null ? {
      seed,
      score: replay.score,
      sector: replay.sector,
      kills: replay.kills,
      parries: replay.parries,
      verified: true,
    } : { ...fallback, verified: false };

    const result = await this.api.submitRun(payload);
    return { result, verifyMs, verifyReason };
  }
}
