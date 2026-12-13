/**
 * Слои музыки подключаются по множителю Перегрева (Глава 7.1):
 *   1) бас   — всегда
 *   2) ударные — всегда
 *   3) арпеджио — с x2.0
 *   4) ведущий — с x4.0
 * quality < 1 отбрасывает верхние слои при просадке fps.
 */
export function activeLayers(overdriveMult: number, quality: number): boolean[] {
  const bass = true;
  const drums = true;
  const arp = overdriveMult >= 2 && quality >= 0.45;
  const lead = overdriveMult >= 4 && quality >= 0.75;
  return [bass, drums, arp, lead];
}
