/**
 * Минимальный срез сохранения, который нужен прогрессии. Пакет sim не
 * зависит от приложения, поэтому описывает только используемые поля.
 * Полный SaveData из приложения подходит сюда по структуре.
 */
export interface SaveData {
  best: {
    score: number;
    sector: number;
    kills: number;
    parries: number;
  };
  totals: {
    runs: number;
    kills: number;
    parries: number;
    bits: number;
  };
}
