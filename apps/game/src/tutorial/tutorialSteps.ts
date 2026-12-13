import type { World } from '@vb/sim';

/** Что произошло в мире с прошлой проверки шага. */
export interface TutorialContext {
  killsGained: boolean;
  ricochetKill: boolean;
  cancelledDash: boolean;
}

export interface TutorialStep {
  id: string;
  title: string;
  hint: string;
  done: (w: World, ctx: TutorialContext) => boolean;
}

/**
 * Восемь шагов обучения. Каждый — данные: текст плюс чистое условие
 * завершения. Никакой логики в самих шагах нет, поэтому их можно
 * переставлять и редактировать, не трогая код.
 */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'touch',
    title: 'ШАГ 1 · КАСАНИЕ',
    hint: 'Коснись экрана и потяни в любую сторону',
    done: (w) => w.run.dragActive,
  },
  {
    id: 'vector',
    title: 'ШАГ 2 · ВЕКТОР',
    hint: 'Отпусти палец — персонаж сорвётся по пунктиру',
    done: (w) => w.run.lastDashBounces >= 1 || w.run.dashBounces >= 1,
  },
  {
    id: 'kill',
    title: 'ШАГ 3 · ПЕРВЫЙ ВРАГ',
    hint: 'Врежься в красный треугольник во время рывка',
    done: (_w, c) => c.killsGained,
  },
  {
    id: 'parry',
    title: 'ШАГ 4 · ПАРИРОВАНИЕ',
    hint: 'Коротко тапни, когда сгусток подлетает вплотную',
    done: (w) => w.run.parryCount > 0,
  },
  {
    id: 'cancel',
    title: 'ШАГ 5 · ОТМЕНА',
    hint: 'Потяни и верни палец в кольцо — рывок отменится, заряд уцелеет',
    done: (_w, c) => c.cancelledDash,
  },
  {
    id: 'ricochet',
    title: 'ШАГ 6 · РИКОШЕТ',
    hint: 'Убей врага после двух отскоков от стен',
    done: (_w, c) => c.ricochetKill,
  },
  {
    id: 'overdrive',
    title: 'ШАГ 7 · ПЕРЕГРЕВ',
    hint: 'Не останавливайся: множитель растёт за каждое убийство',
    done: (w) => w.run.overdriveQ >= 1638,
  },
  {
    id: 'finale',
    title: 'ШАГ 8 · ГРАНИ',
    hint: 'Грани фигуры — это здоровье. Обучение завершено',
    done: () => false,
  },
];
