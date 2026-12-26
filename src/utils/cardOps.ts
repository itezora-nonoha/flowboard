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

/**
 * 新しく追加するカードの order（ボード内の最大値 + 1）。
 * 削除しても order は振り直さないため、カード枚数を使うと既存のカードと重なることがある。
 */
export function nextOrder(cards: Card[]): number {
  return cards.reduce((max, c) => Math.max(max, c.order), -1) + 1;
}

/** 2 枚のカードを「左の列 → 右の列」の向きでつなぐときの src / tgt */
export function orientEdge(a: Card, b: Card): { src: string; tgt: string } {
  return a.col < b.col ? { src: a.id, tgt: b.id } : { src: b.id, tgt: a.id };
}

/**
 * 2 つの列のカード同士をつなげるか。隣り合う列どうしだけつなげる。
 * （1 列目と 3 列目のような一足飛びの接続は、線が間の列を横切ってしまうため作らない）
 */
export function isAdjacentCol(colA: number, colB: number): boolean {
  return Math.abs(colA - colB) === 1;
}

/**
 * 並びを上下反転して表示している列（新しい順）でのドロップ位置を、moveCardInList の beforeId に変換する。
 *  - カードの上にドロップ：見た目ではそのカードの「上」＝データ上はそのカードの「後ろ」に入れる
 *  - 列の空いている所にドロップ：見た目の一番下＝データ上はその列の先頭に入れる
 */
export function beforeIdForReversed(
  cards: Card[],
  movingId: string,
  toCol: number,
  targetId: string | null,
): string | null {
  const rest = cards.filter(c => c.id !== movingId);
  if (targetId) {
    const i = rest.findIndex(c => c.id === targetId);
    return i === -1 ? null : (rest[i + 1]?.id ?? null);
  }
  return rest.find(c => c.col === toCol)?.id ?? null;
}
