import { contentRegistry } from '../content/ContentRegistry';
import type { EnemyStats } from '../content/ContentTypes';
import {
  BLK_CHARGE, BLK_CHASE, BLK_GRAVITY, BLK_ORBIT, BLK_SHOT,
  BLK_SHIELD, BLK_SUMMON, BLK_TELEPORT,
} from '../ai/blocks/BlockTypes';

export interface CodexEntry {
  id: string;
  name: string;
  kind: number;
  /** Чем опасен. */
  threat: string;
  /** Как правильно бить. */
  tip: string;
  /** Лор в духе решётки. */
  lore: string;
  /** Награда Битами за первое открытие. */
  reward: number;
  /** Стоимость в бюджете — порядок в списке. */
  cost: number;
}

const KIND_LORE: Record<number, { lore: string; tip: string; threat: string }> = {
  2: {
    lore: 'Осколок — откол от решётки, потерявший имя. Он не злится, он просто ищет, к кому примкнуть.',
    tip: 'Гасит всё одним касанием рывка. Не трать отскоки — одного хватит.',
    threat: 'прямой бросок с телеграфом',
  },
  3: {
    lore: 'Призма помнит форму света до Взлома. Стреляет тем, что осталось от её памяти.',
    tip: 'Держи парирование наготове: отражённый сгусток снимает её целиком.',
    threat: 'плазменный сгусток раз в три секунды',
  },
  4: {
    lore: 'Бастион вырезал из себя щит — и потерял способность видеть спину.',
    tip: 'В лоб не бей. Заход рикошетом или тап-импульс, чтобы щит погас.',
    threat: 'непробиваемый сектор 140°',
  },
  5: {
    lore: 'Сингулярность — дыра, в которую решётка не смогла зарастить. Она тянет всё, включая прицел.',
    tip: 'Проходи сквозь неё только рывком с двумя отскоками, либо отражённым снарядом.',
    threat: 'искривляет прицел в радиусе 280',
  },
  6: {
    lore: 'Два узла Ткача соединены тем, что было когда-то нитью данных.',
    tip: 'Убей любой узел — второй рассыпется сам. Не стой на линии между ними.',
    threat: 'смертельный луч между узлами',
  },
  7: {
    lore: 'Сервер-Страж закрывает собой разлом. Он не против тебя, он против всего.',
    tip: 'Кольца проходи рывком, веер парируй. Целься в паузы между залпами.',
    threat: 'кольцевые лазеры и залпы веером',
  },
};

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

function rewardFor(def: EnemyStats): number {
  return Math.max(3, Math.round(def.cost / 4) + (def.kind === 7 ? 40 : 0));
}

/**
 * Кодекс собирается из загруженного пака врагов: наименования и блоки
 * берутся оттуда, а лор и подсказки — из таблиц выше.
 */
export function buildCodex(): CodexEntry[] {
  const out: CodexEntry[] = [];

  for (const e of contentRegistry.npcList()) {
    const threats: string[] = [];
    const tips: string[] = [];

    for (const b of e.blocks) {
      const info = BLOCK_LORE[b.type];
      if (info !== undefined) {
        threats.push(info.threat);
        tips.push(info.tip);
        break;
      }
    }

    out.push({
      id: e.id,
      name: e.name,
      kind: e.kind,
      threat: threats.length > 0 ? threats[0] : 'неизвестная угроза',
      tip: tips.length > 0 ? tips[0] : 'присмотрись и найди слабое место',
      lore: `Носитель оболочки «${e.name}» собран из ${e.blocks.length} контуров решётки. Он живёт только между тиками.`,
      reward: rewardFor(e),
      cost: e.cost,
    });
  }

  for (let kind = 2; kind <= 7; kind++) {
    const def = contentRegistry.enemy(kind);
    if (def === null) continue;

    const lore = KIND_LORE[kind];
    if (lore === undefined) continue;

    out.push({
      id: def.id,
      name: def.name,
      kind,
      threat: lore.threat,
      tip: lore.tip,
      lore: lore.lore,
      reward: rewardFor(def),
      cost: def.cost,
    });
  }

  out.sort((a, b) => a.cost - b.cost);
  return out;
}
