/** Команда ввода, привязанная к абсолютному тику забега. */
export interface ReplayCommand {
  tick: number;
  kind: number;
  ax: number;
  ay: number;
}

export type ReplayMetaKind = 'card' | 'buy' | 'close';

/** События между тиками: выбор карты, покупка в терминале, уход. */
export interface ReplayMeta {
  tick: number;
  kind: ReplayMetaKind;
  arg: number;
}

/**
 * Компактный лог забега. Этого достаточно, чтобы побайтово воспроизвести
 * бой в чистом мире и сверить результат — тот же принцип, что будет
 * использоваться серверным валидатором.
 */
export interface RunReplay {
  seed: number;
  ticks: number;
  finalHash: number;
  score: number;
  sector: number;
  kills: number;
  parries: number;
  commands: ReplayCommand[];
  meta: ReplayMeta[];
}

export interface VerifyResult {
  ok: boolean;
  reason: string;
  ms: number;
  hashA: number;
  hashB: number;
}
