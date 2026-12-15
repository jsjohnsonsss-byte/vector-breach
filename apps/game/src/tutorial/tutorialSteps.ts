import type { World } from '@vb/sim';

/** Что произошло в мире с прошлой проверки шага. */
export interface TutorialContext {
  killsGained: boolean;
  cancelledDash: boolean;
  coinPicked: boolean;
}

export interface TutorialStep {
  id: string;
  title: string;
  hint: string;
  /** Текст подсказки системы, показывается один раз при входе в шаг. */
  whisper: string;
  /** Подготовка арены: спавн нужного врага, чистка лишнего. */
  spawn: boolean;
  done: (w: World, ctx: TutorialContext) => boolean;
}

/**
 * Девять шагов обучения. Каждый — данные: текст, признак спавна
 * противника и чистое условие завершения. Проходит за две минуты,
 * но не отпускает, пока игрок не сделает действие сам.
 */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'touch',
    title: 'ШАГ 1 · КАСАНИЕ',
    hint: 'Коснись экрана и потяни в любую сторону',
    whisper: 'Решётка ждёт твоего первого вектора.',
    spawn: false,
    done: (w) => w.run.dragActive,
  },
  {
    id: 'vector',
    title: 'ШАГ 2 · ВЕКТОР',
    hint: 'Отпусти палец — персонаж сорвётся по пунктиру',
    whisper: 'Пока палец держит линию, мир замедляется до пятнадцати процентов.',
    spawn: false,
    done: (w) => w.run.lastDashBounces >= 1 || w.run.dashBounces >= 1,
  },
  {
    id: 'cancel',
    title: 'ШАГ 3 · ОТМЕНА',
    hint: 'Потяни и верни палец в кольцо — рывок отменится, заряд уцелеет',
    whisper: 'Ошибка прицела не тратит энергию, если вернуться в кольцо.',
    spawn: false,
    done: (_w, c) => c.cancelledDash,
  },
  {
    id: 'kill',
    title: 'ШАГ 4 · ПЕРВЫЙ ВРАГ',
    hint: 'Врежься в контур во время рывка',
    whisper: 'Осколок рассыпается от одного касания в рывке.',
    spawn: true,
    done: (_w, c) => c.killsGained,
  },
  {
    id: 'parry',
    title: 'ШАГ 5 · ПАРИРОВАНИЕ',
    hint: 'Коротко тапни, когда сгусток подлетает вплотную',
    whisper: 'Отражённый снаряд летит обратно с тройной силой.',
    spawn: true,
    done: (w) => w.run.parryCount > 0,
  },
  {
    id: 'charges',
    title: 'ШАГ 6 · ЗАРЯДЫ',
    hint: 'Сделай два рывка подряд — заряды восстанавливаются сами',
    whisper: 'Убийство в рывке возвращает заряд мгновенно.',
    spawn: true,
    done: (w) => w.run.dashCount >= 2,
  },
  {
    id: 'overdrive',
    title: 'ШАГ 7 · ПЕРЕГРЕВ',
    hint: 'Не останавливайся: множитель растёт за каждое убийство',
    whisper: 'На высоком множителе Кэш идёт вдвое быстрее.',
    spawn: true,
    done: (w) => w.run.overdriveQ >= 1638,
  },
  {
    id: 'grains',
    title: 'ШАГ 8 · ГРАНИ',
    hint: 'Грани фигуры — это здоровье. Потеря грани меняет форму',
    whisper: 'Пятиугольник, квадрат, треугольник, линия, крест.',
    spawn: true,
    done: (w) => (w.store.hp[w.playerIndex] >> 10) < 5,
  },
  {
    id: 'finale',
    title: 'ШАГ 9 · ГОТОВ',
    hint: 'Обучение завершено. Смерть не сбрасывает прогресс',
    whisper: 'Решётка запомнила тебя. Дальше — сам.',
    spawn: false,
    done: () => false,
  },
];
