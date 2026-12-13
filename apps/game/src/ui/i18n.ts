const DICT = {
  appTitle: 'VECTOR BREACH',
  appSubtitle: 'НЕОНОВЫЙ ВЗЛОМ',
  play: 'ИГРАТЬ',
  tutorial: 'ОБУЧЕНИЕ',
  settings: 'НАСТРОЙКИ',
  back: 'НАЗАД',
  record: 'РЕКОРД',
  sector: 'СЕКТОР',
  kills: 'УБИТО',
  parries: 'ПАРИЙ',
  bits: 'БИТЫ',
  restart: 'ЗАНОВО',
  toHub: 'В МЕНЮ',
  headphones: '◄))  ЛУЧШЕ В НАУШНИКАХ',
  hintHub: 'Свайп — рывок. Тап — импульс. Рикошет решает.',
  soundSoon: 'Лучше в наушниках: слышны все слои музыки',
} as const;

export type I18nKey = keyof typeof DICT;

export function t(key: I18nKey): string {
  return DICT[key];
}
