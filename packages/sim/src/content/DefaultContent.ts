import {
  BLK_CHARGE,
  BLK_CHASE,
  BLK_GRAVITY,
  BLK_ORBIT,
  BLK_SHOT,
  BLK_SHIELD,
  BLK_SUMMON,
  BLK_TELEPORT,
} from '../ai/blocks/BlockTypes';
import type { BalanceNumbers, EnemyStats, NpcBlock } from './ContentTypes';

const C_SHARD = 0xff0055;
const C_PRISM = 0xb44bff;
const C_BASTION = 0xff7700;
const C_SING = 0x8a2bff;
const C_WEAVER = 0xff0055;
const C_BOSS = 0xff7700;

const NPC_COLORS = [
  0xff0055,
  0xb44bff,
  0xff7700,
  0x00f3ff,
  0x8a2bff,
  0xff2e6a,
  0x9fe8ff,
  0xc85cff,
];

function block(type: number): NpcBlock {
  if (type === BLK_CHASE) return { type, dur: 240, power: 300, count: 1 };
  if (type === BLK_CHARGE) return { type, dur: 180, power: 380, count: 1 };
  if (type === BLK_SHOT) return { type, dur: 240, power: 520, count: 1 };
  if (type === BLK_ORBIT) return { type, dur: 240, power: 260, count: 1 };
  if (type === BLK_SHIELD) return { type, dur: 240, power: 0, count: 1 };
  if (type === BLK_TELEPORT) return { type, dur: 200, power: 0, count: 1 };
  if (type === BLK_SUMMON) return { type, dur: 240, power: 0, count: 2 };
  return { type, dur: 220, power: 260, count: 1 };
}

interface RawNpc {
  name: string;
  blocks: number[];
  hp: number;
  radius: number;
  cost: number;
  from: number;
  to: number;
  lore: string;
}

const RAW_NPCS: RawNpc[] = [
  { name: 'КЛИНОК', blocks: [BLK_CHARGE], hp: 120, radius: 20, cost: 30, from: 1, to: 10, lore: 'Он не умеет тормозить — только выбирает линию.' },
  { name: 'ГРАВИТОН', blocks: [BLK_GRAVITY], hp: 160, radius: 24, cost: 55, from: 6, to: 20, lore: 'Носит в себе точку, к которой всё падает.' },
  { name: 'ЩИТ-СТРАЖ', blocks: [BLK_SHIELD], hp: 200, radius: 26, cost: 50, from: 4, to: 16, lore: 'Закрылся от мира и злится, когда его трогают.' },
  { name: 'ТАРАН', blocks: [BLK_CHARGE], hp: 140, radius: 22, cost: 40, from: 2, to: 12, lore: 'Разгоняется один раз и не меняет решения.' },
  { name: 'ДУБЛЬ', blocks: [BLK_SUMMON], hp: 130, radius: 20, cost: 45, from: 5, to: 18, lore: 'Один становится тремя. Потом пятью.' },
  { name: 'РАЗЛОМ', blocks: [BLK_TELEPORT], hp: 110, radius: 18, cost: 45, from: 4, to: 16, lore: 'Прыгает туда, где тебе неудобно.' },
  { name: 'ОРБИТА', blocks: [BLK_ORBIT], hp: 120, radius: 20, cost: 40, from: 3, to: 14, lore: 'Кружит и ждёт, пока ты устанешь.' },
  { name: 'СТРЕЛОК', blocks: [BLK_SHOT], hp: 110, radius: 18, cost: 35, from: 2, to: 12, lore: 'Стреляет ровно тогда, когда ты расслабился.' },
  { name: 'ПРИЗЫВАТЕЛЬ', blocks: [BLK_SUMMON], hp: 150, radius: 24, cost: 50, from: 7, to: 20, lore: 'Его сила — в тех, кто рядом с ним.' },
  { name: 'ТЕЛЕПОРТ', blocks: [BLK_TELEPORT], hp: 120, radius: 20, cost: 50, from: 6, to: 18, lore: 'Не любит стоять на месте. И тебе не советует.' },
  { name: 'ПЛАЗМА', blocks: [BLK_SHOT], hp: 130, radius: 22, cost: 40, from: 3, to: 14, lore: 'Медленный залп, но широкий веер.' },
  { name: 'ЯДРО', blocks: [BLK_GRAVITY], hp: 180, radius: 26, cost: 60, from: 8, to: 22, lore: 'Тянет, пока ты не окажешься слишком близко.' },
  { name: 'СТРАЖ-ЩИТ', blocks: [BLK_SHIELD, BLK_CHASE], hp: 220, radius: 26, cost: 65, from: 6, to: 18, lore: 'Щит впереди, шаг ровный. Ошибок не прощает.' },
  { name: 'КОПЬЕ', blocks: [BLK_CHARGE], hp: 130, radius: 20, cost: 42, from: 2, to: 12, lore: 'Длинная линия, короткий замах.' },
  { name: 'ВЕЕР', blocks: [BLK_SHOT], hp: 120, radius: 20, cost: 38, from: 3, to: 14, lore: 'Три сгустка вместо одного.' },
  { name: 'СПУТНИК', blocks: [BLK_ORBIT], hp: 130, radius: 20, cost: 44, from: 4, to: 15, lore: 'Всегда сбоку. Всегда на расстоянии.' },
  { name: 'ПАУК', blocks: [BLK_SUMMON], hp: 160, radius: 24, cost: 55, from: 8, to: 20, lore: 'Плетёт выводок из воздуха.' },
  { name: 'ПРЫГУН', blocks: [BLK_TELEPORT], hp: 120, radius: 18, cost: 48, from: 5, to: 17, lore: 'Исчезает раньше, чем ты решишь.' },
  { name: 'ПРЕСС', blocks: [BLK_GRAVITY], hp: 190, radius: 26, cost: 62, from: 9, to: 22, lore: 'Тяжесть без формы.' },
  { name: 'БЕГУН', blocks: [BLK_CHASE], hp: 100, radius: 16, cost: 25, from: 1, to: 9, lore: 'Просто идёт. Этого достаточно.' },
  { name: 'МОЛОТ', blocks: [BLK_CHARGE], hp: 170, radius: 24, cost: 52, from: 5, to: 16, lore: 'Замах долгий, удар короткий.' },
  { name: 'ЗАЛП', blocks: [BLK_SHOT], hp: 140, radius: 22, cost: 46, from: 4, to: 15, lore: 'Стреляет очередью по три.' },
  { name: 'КОЛЬЦО', blocks: [BLK_ORBIT], hp: 150, radius: 24, cost: 50, from: 5, to: 17, lore: 'Держит круг и не пускает внутрь.' },
  { name: 'ГНЕЗДО', blocks: [BLK_SUMMON], hp: 170, radius: 26, cost: 58, from: 7, to: 19, lore: 'Стоит и рожает осколков.' },
  { name: 'ИСКРА', blocks: [BLK_TELEPORT], hp: 100, radius: 16, cost: 40, from: 4, to: 14, lore: 'Мигает по арене.' },
  { name: 'ВОРОНКА', blocks: [BLK_GRAVITY], hp: 200, radius: 28, cost: 66, from: 10, to: 22, lore: 'Тихо, но тянет к центру.' },
  { name: 'ЛЕЗВИЕ', blocks: [BLK_CHARGE], hp: 150, radius: 22, cost: 48, from: 4, to: 15, lore: 'Режет по прямой.' },
  { name: 'ТРИПЛЕТ', blocks: [BLK_SHOT], hp: 130, radius: 20, cost: 44, from: 5, to: 16, lore: 'Три ствола, один залп.' },
  { name: 'ХРАНИТЕЛЬ', blocks: [BLK_SHIELD], hp: 230, radius: 28, cost: 70, from: 8, to: 20, lore: 'Стоит стеной.' },
  { name: 'СТРАЖ-ОРБИТА', blocks: [BLK_ORBIT, BLK_SHIELD], hp: 210, radius: 26, cost: 72, from: 9, to: 21, lore: 'Кружит, закрывшись.' },
  { name: 'ПРИЗМА-МАЛАЯ', blocks: [BLK_SHOT], hp: 120, radius: 18, cost: 36, from: 2, to: 11, lore: 'Маленькая, но стреляет точно.' },
  { name: 'ТЯГАЧ', blocks: [BLK_GRAVITY], hp: 180, radius: 26, cost: 58, from: 8, to: 19, lore: 'Тянет и не отпускает.' },
  { name: 'РОЙ', blocks: [BLK_SUMMON], hp: 140, radius: 22, cost: 54, from: 6, to: 18, lore: 'Один зовёт многих.' },
  { name: 'СКАЧОК', blocks: [BLK_TELEPORT], hp: 130, radius: 20, cost: 46, from: 5, to: 16, lore: 'Прыжок за спину.' },
  { name: 'НАПОР', blocks: [BLK_CHARGE], hp: 160, radius: 24, cost: 50, from: 4, to: 15, lore: 'Идёт напролом.' },
  { name: 'ДРОБЬ', blocks: [BLK_SHOT], hp: 140, radius: 20, cost: 42, from: 3, to: 13, lore: 'Сыплет сгустками.' },
  { name: 'КАРУСЕЛЬ', blocks: [BLK_ORBIT], hp: 160, radius: 24, cost: 52, from: 6, to: 17, lore: 'Вращается вокруг тебя.' },
  { name: 'ЩИТОНОСЕЦ', blocks: [BLK_SHIELD], hp: 240, radius: 28, cost: 74, from: 9, to: 21, lore: 'Щит — его лицо.' },
  { name: 'ПУЛЬСАР', blocks: [BLK_CHASE, BLK_SHOT], hp: 150, radius: 22, cost: 56, from: 6, to: 18, lore: 'Подходит и стреляет.' },
  { name: 'СТЯГ', blocks: [BLK_GRAVITY], hp: 190, radius: 26, cost: 60, from: 9, to: 21, lore: 'Собирает всё к себе.' },
  { name: 'ВЫВОДОК', blocks: [BLK_SUMMON], hp: 150, radius: 24, cost: 56, from: 7, to: 19, lore: 'Дети идут первыми.' },
  { name: 'МЕРЦАНИЕ', blocks: [BLK_TELEPORT], hp: 110, radius: 18, cost: 44, from: 5, to: 16, lore: 'То здесь, то нет.' },
  { name: 'ОБРЫВ', blocks: [BLK_CHARGE], hp: 170, radius: 24, cost: 54, from: 6, to: 17, lore: 'Разгон без предупреждения.' },
  { name: 'СЕТКА', blocks: [BLK_SHOT], hp: 150, radius: 22, cost: 48, from: 5, to: 16, lore: 'Стреляет по дуге.' },
  { name: 'ВИТОК', blocks: [BLK_ORBIT], hp: 170, radius: 24, cost: 56, from: 7, to: 18, lore: 'Спираль вокруг цели.' },
  { name: 'БАСТИОН-МАЛЫЙ', blocks: [BLK_SHIELD], hp: 210, radius: 26, cost: 64, from: 7, to: 19, lore: 'Меньше бастиона, злее.' },
  { name: 'КРЮК', blocks: [BLK_GRAVITY], hp: 160, radius: 24, cost: 52, from: 7, to: 18, lore: 'Цепляет и тянет.' },
  { name: 'УЛЕЙ', blocks: [BLK_SUMMON], hp: 180, radius: 26, cost: 62, from: 9, to: 22, lore: 'Жужжит и зовёт.' },
  { name: 'СДВИГ', blocks: [BLK_TELEPORT], hp: 140, radius: 20, cost: 50, from: 6, to: 17, lore: 'Смещается в момент удара.' },
  { name: 'ВЕЧНЫЙ ЧАСОВОЙ', blocks: [BLK_SHIELD, BLK_ORBIT, BLK_SHOT], hp: 320, radius: 30, cost: 95, from: 12, to: 24, lore: 'Последний страж решётки. Кружит, закрывается и бьёт.' },
];

function buildNpcs(): EnemyStats[] {
  const out: EnemyStats[] = [];

  for (let i = 0; i < RAW_NPCS.length; i++) {
    const r = RAW_NPCS[i];

    out.push({
      id: `npc_${String(i + 1).padStart(2, '0')}`,
      kind: 9,
      name: r.name,
      radius: r.radius,
      hp: r.hp,
      cash: Math.max(3, Math.round(r.cost / 2)),
      cost: r.cost,
      sides: 3 + (i % 4),
      spin: 120 + (i % 5) * 60,
      color: NPC_COLORS[i % NPC_COLORS.length],
      minSector: r.from,
      maxSector: r.to,
      every: 0,
      priority: 50 + i,
      enabled: true,
      blocks: r.blocks.map((t) => block(t)),
      boss: false,
      lore: r.lore,
    });
  }

  return out;
}

/** Шесть классических архетипов: поведение задано кодом, не блоками. */
export const DEFAULT_ARCHETYPES: EnemyStats[] = [
  {
    id: 'boss5', kind: 7, name: 'СЕРВЕР-СТРАЖ', radius: 60, hp: 2500, cash: 250, cost: 0,
    sides: 6, spin: 110, color: C_BOSS, minSector: 5, maxSector: 30, every: 0, priority: 0,
    enabled: true, blocks: [], boss: true, lore: 'Сервер-Страж закрывает собой разлом.',
  },
  {
    id: 'singularity', kind: 5, name: 'СИНГУЛЯРНОСТЬ', radius: 30, hp: 300, cash: 40, cost: 60,
    sides: 6, spin: 90, color: C_SING, minSector: 4, maxSector: 30, every: 9, priority: 10,
    enabled: true, blocks: [], boss: false, lore: 'Дыра, в которую решётка не смогла зарастить.',
  },
  {
    id: 'weaver', kind: 6, name: 'ТКАЧ', radius: 20, hp: 120, cash: 35, cost: 55,
    sides: 3, spin: 500, color: C_WEAVER, minSector: 4, maxSector: 30, every: 7, priority: 20,
    enabled: true, blocks: [], boss: false, lore: 'Два узла, соединённые нитью данных.',
  },
  {
    id: 'bastion', kind: 4, name: 'БАСТИОН', radius: 26, hp: 220, cash: 25, cost: 45,
    sides: 4, spin: 0, color: C_BASTION, minSector: 3, maxSector: 30, every: 4, priority: 30,
    enabled: true, blocks: [], boss: false, lore: 'Вырезал из себя щит и потерял спину.',
  },
  {
    id: 'prism', kind: 3, name: 'СНАЙПЕР-ПРИЗМА', radius: 20, hp: 150, cash: 20, cost: 35,
    sides: 4, spin: 0, color: C_PRISM, minSector: 1, maxSector: 30, every: 3, priority: 40,
    enabled: true, blocks: [], boss: false, lore: 'Помнит форму света до Взлома.',
  },
  {
    id: 'shard', kind: 2, name: 'ОСКОЛОК', radius: 18, hp: 100, cash: 10, cost: 20,
    sides: 3, spin: 420, color: C_SHARD, minSector: 1, maxSector: 30, every: 0, priority: 90,
    enabled: true, blocks: [], boss: false, lore: 'Откол от решётки, потерявший имя.',
  },
];

export const DEFAULT_ENEMIES: EnemyStats[] = [...DEFAULT_ARCHETYPES, ...buildNpcs()];

export const DEFAULT_BALANCE: BalanceNumbers = {
  sectorDurationSec: 45,
  bossSectorDurationSec: 90,
  sectorBaseKills: 6,
  sectorKillStep: 2,
  dashDamageBase: 100,
  parryDamage: 300,
  pulseRadius: 130,
  pulseCooldownMs: 750,
  deathLockMs: 1580,
  overdriveMax: 8,
  cashPerBit: 40,
  terminalPrice: 250,
  rerollPrice: 50,
};
