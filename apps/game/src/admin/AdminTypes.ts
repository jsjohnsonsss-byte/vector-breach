import type { BalanceNumbers } from '@vb/sim';

export type AdminRole = 'locked' | 'dev';

export interface EnemyOverride {
  hp?: number;
  cash?: number;
  radius?: number;
  sides?: number;
  spin?: number;
  minSector?: number;
  every?: number;
  priority?: number;
  color?: number;
  enabled?: boolean;
}

export interface CardOverride {
  name?: string;
  short?: string;
}

export interface AdminOverrides {
  version: number;
  /** Ключ — строковый id врага (kind у блочных НПС одинаковый). */
  enemies: Record<string, EnemyOverride>;
  balance: Partial<BalanceNumbers>;
  /** Ключ — id карты строкой. */
  cards: Record<string, CardOverride>;
}

export interface AdminSave {
  role: AdminRole;
  unlockedAt: number;
  overrides: AdminOverrides;
}

export function emptyOverrides(): AdminOverrides {
  return { version: 1, enemies: {}, balance: {}, cards: {} };
}

export function emptyAdminSave(): AdminSave {
  return { role: 'locked', unlockedAt: 0, overrides: emptyOverrides() };
}
