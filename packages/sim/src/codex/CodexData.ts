import { contentRegistry } from '../content/ContentRegistry';
import type { EnemyStats } from '../content/ContentTypes';
import {
  BLK_CHARGE, BLK_CHASE, BLK_GRAVITY, BLK_ORBIT,
  BLK_SHOT, BLK_SHIELD, BLK_SUMMON, BLK_TELEPORT,
} from '../ai/blocks/BlockTypes';

export interface CodexEntry {
  id: string;
  name: string;
  kind: number;
  threat: string;
  tip: string;
  lore: string;
  reward: number;
  cost: number;
}

const BLOCK_LORE: Record<number, { threat: string; tip: string }> = {
  [BLK_CHASE]: { threat: 'идёт напролом', tip: 'уводи в стену и бей на отскоке' },
  [BLK_CHARGE]: { threat: 'разгон после замаха', tip: 'уходи в сторону — он не тормозит' },
  [BLK_SHOT]: { threat: 'стреляет очередью', tip: 'парируй первый сгусток, остальные разлетятся' },
  [BLK_ORBIT]: { threat: 'держит дистанцию по кругу', tip: 'не гонись — жди на выходе с орбиты' },
  [BLK_SHIELD]: { threat: 'закрыт щитом', tip: 'тап гасит щит на секунду' },
  [BLK_TELEPORT]: { threat: 'прыгает рядом', tip: 'бей сразу после вспышки — он уязвим' },
  [BLK_SUMMON]: { threat: 'зовёт осколков', tip: 'сначала убей его, призыв исчезнет' },
  [BLK_GRAVITY]: { threat: 'тянет к себе', tip: 'рывок разрывает хват, не стой в поле' },
};

const FALLBACK_NPCS: WeightedDef[] = [];

interface WeightedDef {
  id: string;
  name: string;
  block: number;
  cost: number;
  lore: string;
}

const FALLBACK_LIST: WeightedDef[] = [
  { id: 'npc_blade', name: 'КЛИНОК', block: BLK_CHARGE, cost: 30, lore: 'Он не умеет тормозить. Только выбирает линию.' },
  { id: 'npc_graviton', name: 'ГРАВИТОН', block: BLK_GRAVITY, cost: 55, lore: 'Носит в себе точку, к которой всё падает.' },
  { id: 'npc_shield', name: 'ЩИТ-СТРАЖ', block: BLK_SHIELD, cost: 50, lore: 'Закрылся от мира и злится, когда его трогают.' },
  { id: 'npc_ram', name: 'ТАРАН', block: BLK_CHARGE, cost: 40, lore: 'Разгоняется один раз и не меняет решения.' },
  { id: 'npc_double', name: 'ДУБЛЬ', block: BLK_SUMMON, cost: 45, lore: 'Один становится тремя. Потом пятью.' },
  { id: 'npc_rift', name: 'РАЗЛОМ', block: BLK_TELEPORT, cost: 45, lore: 'Прыгает туда, где тебе неудобно.' },
  { id: 'npc_orbit', name: 'ОРБИТА', block: BLK_ORBIT, cost: 40, lore: 'Кружит и ждёт, пока ты устанешь.' },
  { id: 'npc_shooter', name: 'СТРЕЛОК', block: BLK_SHOT, cost: 35, lore: 'Стреляет ровно в тот момент, когда ты расслабился.' },
  { id: 'npc_summoner', name: 'ПРИЗЫВАТЕЛЬ', block: BLK_SUMMON, cost: 50, lore: 'Его сила — в тех, кто рядом с ним.' },
  { id: 'npc_teleport', name: 'ТЕЛЕПОРТ', block: BLK_TELEPORT, cost: 50, lore: 'Не любит стоять на месте. И тебе не советует.' },
  { id: 'npc_plasma', name: 'ПЛАЗМА', block: BLK_SHOT, cost: 40, lore: 'Медленный залп, но широкий веер.' },
  { id: 'npc_core', name: 'ЯДРО', block: BLK_GRAVITY, cost: 60, lore: 'Тянет, пока ты не окажешься слишком близко.' },
];

function rewardFor(cost: number, kind: number): number {
  return Math.max(3, Math.round(cost / 4) + (kind === 7 ? 40 : 0));
}

function entryFromDef(def: EnemyStats): CodexEntry | null {
  if (def.blocks.length === 0) return null;
  const info = BLOCK_LORE[def.blocks[0].type];
  if (info === undefined) return null;

  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    threat: info.threat,
    tip: info.tip,
    lore: `Носитель оболочки «${def.name}» собран из ${def.blocks.length} контуров решётки. Он живёт только между тиками.`,
    reward: rewardFor(def.cost, def.kind),
    cost: def.cost,
  };
}

function fallbackEntries(): CodexEntry[] {
  const out: CodexEntry[] = [];
  for (const f of FALLBACK_LIST) {
    const info = BLOCK_LORE[f.block];
    if (info === undefined) continue;
    out.push({
      id: f.id, name: f.name, kind: 9,
      threat: info.threat, tip: info.tip, lore: f.lore,
      reward: rewardFor(f.cost, 9), cost: f.cost,
    });
  }
  return out;
}

export function buildCodex(): CodexEntry[] {
  const out: CodexEntry[] = [];
  const npcs = contentRegistry.npcList();

  if (npcs.length > 0) {
    for (const def of npcs) {
      const e = entryFromDef(def);
      if (e !== null) out.push(e);
    }
  } else {
    out.push(...fallbackEntries());
  }

  for (let kind = 2; kind <= 7; kind++) {
    const def = contentRegistry.enemy(kind);
    if (def === null) continue;
    const info = BLOCK_LORE[BLK_CHASE];
    out.push({
      id: def.id, name: def.name, kind,
      threat: info.threat, tip: info.tip,
      lore: `Архетип «${def.name}» — один из базовых контуров решётки.`,
      reward: rewardFor(def.cost, kind), cost: def.cost,
    });
  }

  out.sort((a, b) => a.cost - b.cost);
  return out;
}

void FALLBACK_NPCS;
