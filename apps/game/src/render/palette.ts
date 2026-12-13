/**
 * Цвет фигуры игрока. Меняется косметической палитрой и читается
 * рендерером в момент отрисовки — без пересборки слоёв.
 */
let playerHex = 0x00f3ff;

export function setPlayerPalette(hex: number): void {
  playerHex = hex;
}

export function playerColorHex(): number {
  return playerHex;
}
