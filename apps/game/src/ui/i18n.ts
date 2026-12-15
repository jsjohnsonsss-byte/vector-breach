export type Lang = 'ru' | 'en';

const KEY = 'vb.lang.v1';

const RU = {
  appTitle: 'VECTOR BREACH',
  appSubtitle: 'НЕОНОВЫЙ ВЗЛОМ',
  play: 'ИГРАТЬ',
  modes: 'РЕЖИМЫ',
  tutorial: 'ОБУЧЕНИЕ',
  settings: 'НАСТРОЙКИ',
  profile: 'ПРОФИЛЬ',
  rating: 'РЕЙТИНГ',
  clan: 'КЛАН',
  chat: 'ЧАТ',
  admin: 'АДМИНКА',
  back: 'НАЗАД',
  level: 'УРОВЕНЬ',
  record: 'РЕКОРД',
  sector: 'СЕКТОР',
  kills: 'УБИТО',
  parries: 'ПАРИЙ',
  bits: 'БИТЫ',
  depth: 'ГЛУБИНА',
  restart: 'ЗАНОВО',
  toHub: 'В МЕНЮ',
  headphones: '◄))  ЛУЧШЕ В НАУШНИКАХ',
  hintHub: 'Свайп — рывок. Тап — импульс. Рикошет решает.',
  soundSoon: 'Лучше в наушниках: слышны все слои музыки',
  difficulty: 'СЛОЖНОСТЬ',
  modesHint: 'Режимы отличаются правилами, а не только числами.',
  startMode: 'НАЧАТЬ',
  modeBest: 'РЕКОРД',
  modeWins: 'ПОБЕД',
  language: 'ЯЗЫК',
  langRu: 'РУССКИЙ',
  langEn: 'ENGLISH',
  musicPick: 'ВЫБОР МУЗЫКИ',
  controls: 'УПРАВЛЕНИЕ',
  video: 'ВИДЕО',
  sound: 'ЗВУК',
  access: 'ДОСТУП',
  other: 'ПРОЧЕЕ',
  resetProgress: 'СБРОСИТЬ ПРОГРЕСС',
  resetHint: 'Сброс обнуляет рекорды и Биты, настройки и музыка остаются.',
  aimScheme: 'Схема прицеливания',
  aimSlingshot: 'РОГАТКА',
  aimPointer: 'УКАЗКА',
  prediction: 'Дальность предпросмотра',
  safeVisuals: 'Safe Visuals (вспышки ≤ 3 Гц)',
  outdoor: 'Outdoor Mode (высокий контраст)',
  master: 'Мастер',
  musicVol: 'Музыка',
  sfxVol: 'Эффекты',
  btOffset: 'Компенсация Bluetooth, мс',
  haptics: 'Виброотклик',
  unlockCode: 'КОДОВАЯ ФРАЗА',
  unlockOpen: 'ОТКРЫТЬ',
  unlockOk: 'Доступ открыт · в хабе появилась АДМИНКА',
  unlockBad: 'Код не подошёл',
} as const;

export type I18nKey = keyof typeof RU;

const EN: Record<I18nKey, string> = {
  appTitle: 'VECTOR BREACH',
  appSubtitle: 'NEON BREACH',
  play: 'PLAY',
  modes: 'MODES',
  tutorial: 'TUTORIAL',
  settings: 'SETTINGS',
  profile: 'PROFILE',
  rating: 'RANKING',
  clan: 'CLAN',
  chat: 'CHAT',
  admin: 'ADMIN',
  back: 'BACK',
  level: 'LEVEL',
  record: 'RECORD',
  sector: 'SECTOR',
  kills: 'KILLS',
  parries: 'PARRIES',
  bits: 'BITS',
  depth: 'DEPTH',
  restart: 'RESTART',
  toHub: 'TO MENU',
  headphones: '◄))  HEADPHONES RECOMMENDED',
  hintHub: 'Swipe to dash. Tap to pulse. Ricochet decides.',
  soundSoon: 'Best in headphones: all music layers audible',
  difficulty: 'DIFFICULTY',
  modesHint: 'Modes differ by rules, not just numbers.',
  startMode: 'START',
  modeBest: 'BEST',
  modeWins: 'WINS',
  language: 'LANGUAGE',
  langRu: 'РУССКИЙ',
  langEn: 'ENGLISH',
  musicPick: 'MUSIC SELECT',
  controls: 'CONTROLS',
  video: 'VIDEO',
  sound: 'AUDIO',
  access: 'ACCESS',
  other: 'OTHER',
  resetProgress: 'RESET PROGRESS',
  resetHint: 'Reset clears records and Bits; settings and music stay.',
  aimScheme: 'Aim scheme',
  aimSlingshot: 'SLINGSHOT',
  aimPointer: 'POINTER',
  prediction: 'Prediction bounces',
  safeVisuals: 'Safe Visuals (flashes ≤ 3 Hz)',
  outdoor: 'Outdoor Mode (high contrast)',
  master: 'Master',
  musicVol: 'Music',
  sfxVol: 'Effects',
  btOffset: 'Bluetooth offset, ms',
  haptics: 'Haptics',
  unlockCode: 'ACCESS PHRASE',
  unlockOpen: 'UNLOCK',
  unlockOk: 'Access granted · ADMIN button appeared',
  unlockBad: 'Wrong code',
};

const DICTS: Record<Lang, Record<I18nKey, string>> = { ru: RU, en: EN };

function loadLang(): Lang {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === 'en' ? 'en' : 'ru';
  } catch {
    return 'ru';
  }
}

let current: Lang = loadLang();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  current = lang === 'en' ? 'en' : 'ru';

  try {
    localStorage.setItem(KEY, current);
  } catch {
    // приватный режим
  }
}

export function t(key: I18nKey): string {
  return DICTS[current][key];
}

export const LANG_OPTIONS: Array<{ id: Lang; label: string }> = [
  { id: 'ru', label: 'РУССКИЙ' },
  { id: 'en', label: 'ENGLISH' },
];
