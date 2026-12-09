import type { Card, Edge } from '../types';

export const today = () => new Date().toISOString().slice(0, 10);

/**
 * 完了状態の伝播（右 → 左）。
 * 右側への接続があるカードは、接続先がすべて完了したときだけ完了になる。
 * 接続のないカードはユーザーが直接操作した状態をそのまま保つ。
 */
export function recomputeDone(cards: Card[], edges: Edge[]): Card[] {
  const updated = cards.map(c => ({ ...c }));
  const colCount = Math.max(...updated.map(c => c.col), 0) + 1;

  for (let col = colCount - 2; col >= 0; col--) {
    updated.filter(c => c.col === col).forEach(card => {
      const outEdges = edges.filter(e => e.src === card.id);
      if (outEdges.length === 0) return;
      const allDone = outEdges.every(e => updated.find(c => c.id === e.tgt)?.done ?? false);
      if (allDone) {
        if (!card.done) { card.done = true; card.completedAt = today(); }
      } else {
        card.done = false;
        card.completedAt = null;
      }
    });
  }
  return updated;
}
