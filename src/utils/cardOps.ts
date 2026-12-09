import type { Card } from '../types';

/**
 * カードを別の列・位置へ移動し、order を全体で振り直して返す。
 * beforeId が null のときは移動先の列の末尾に置く。
 */
export function moveCardInList(
  cards: Card[],
  cardId: string,
  toCol: number,
  beforeId: string | null,
): Card[] {
  const moved = cards.find(c => c.id === cardId);
  if (!moved || beforeId === cardId) return cards;

  const rest = cards.filter(c => c.id !== cardId);
  const beforeIdx = beforeId ? rest.findIndex(c => c.id === beforeId) : -1;
  rest.splice(beforeIdx === -1 ? rest.length : beforeIdx, 0, { ...moved, col: toCol });
  return rest.map((c, i) => ({ ...c, order: i }));
}
