const DICT = {
  appTitle: 'VECTOR BREACH',
  appSubtitle: 'НЕОНОВЫЙ ВЗЛОМ',
  play: 'ИГРАТЬ',
  tutorial: 'ОБУЧЕНИЕ',
  settings: 'НАСТРОЙКИ',
  profile: 'ПРОФИЛЬ',
  chat: 'ЧАТ',
  achievements: 'ДОСТИЖЕНИЯ',
  cosmetics: 'КОСМЕТИКА',
  titles: 'ТИТУЛЫ',
  palettes: 'ПАЛИТРЫ',
  palette: 'Палитра',
  stats: 'СТАТИСТИКА',
  meta: 'РАЗДЕЛЫ',
  level: 'УРОВЕНЬ',
  back: 'НАЗАД',
  record: 'РЕКОРД',
  sector: 'СЕКТОР',
  kills: 'УБИТО',
  parries: 'ПАРИЙ',
  runs: 'ЗАБЕГОВ',
  deaths: 'СМЕРТЕЙ',
  peak: 'ПИК ПЕРЕГРЕВА',
  bits: 'БИТЫ',
  restart: 'ЗАНОВО',
  toHub: 'В МЕНЮ',
  send: 'ОТПР.',
  chatPlaceholder: 'Сообщение…',
  headphones: '◄))  ЛУЧШЕ В НАУШНИКАХ',
  hintHub: 'Свайп — рывок. Тап — импульс. Рикошет решает.',
  soundSoon: 'Лучше в наушниках: слышны все слои музыки',
} as const;

export type I18nKey = keyof typeof DICT;

export function t(key: I18nKey): string {
  return DICT[key];
}
