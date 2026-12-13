import { ONE } from './Fx';

/**
 * Таблицы синуса и косинуса. Построены детерминированно: только +, -, *, /
 * над double (эти операции IEEE-754 заданы точно), поэтому таблица
 * бит-в-бит одинакова на ARM и x86. Math.sin/cos здесь сознательно НЕ
 * используются — их последний бит зависит от платформы.
 */

export const TRIG_STEPS = 4096;

const COS_TABLE = new Int32Array(TRIG_STEPS);
const SIN_TABLE = new Int32Array(TRIG_STEPS);

const QUARTER_PI = Math.PI / 4;

function sinSeries(x: number): number {
  const x2 = x * x;
  let term = x;
  let sum = x;
  for (let i = 1; i <= 9; i++) {
    term = (-term * x2) / (2 * i * (2 * i + 1));
    sum += term;
  }
  return sum;
}

function cosSeries(x: number): number {
  const x2 = x * x;
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 9; i++) {
    term = (-term * x2) / ((2 * i - 1) * (2 * i));
    sum += term;
  }
  return sum;
}

function buildTables(): void {
  for (let i = 0; i < TRIG_STEPS; i++) {
    const turns = i / TRIG_STEPS;
    const quadrant = Math.floor(turns * 4);
    const a = (turns * 4 - quadrant) * QUARTER_PI;
    const s = sinSeries(a);
    const c = cosSeries(a);

    let sin: number;
    let cos: number;
    if (quadrant === 0) {
      sin = s;
      cos = c;
    } else if (quadrant === 1) {
      sin = c;
      cos = -s;
    } else if (quadrant === 2) {
      sin = -s;
      cos = -c;
    } else {
      sin = -c;
      cos = s;
    }

    SIN_TABLE[i] = Math.round(sin * ONE);
    COS_TABLE[i] = Math.round(cos * ONE);
  }
}

buildTables();

export function wrapTurn(turns: number): number {
  let t = turns % TRIG_STEPS;
  if (t < 0) t += TRIG_STEPS;
  return t;
}

export function sinQ(turns: number): number {
  return SIN_TABLE[wrapTurn(turns)];
}

export function cosQ(turns: number): number {
  return COS_TABLE[wrapTurn(turns)];
}

export function degreesToTurns(deg: number): number {
  return Math.round((deg / 360) * TRIG_STEPS);
}

export function turnsToDegrees(turns: number): number {
  return (turns / TRIG_STEPS) * 360;
}
