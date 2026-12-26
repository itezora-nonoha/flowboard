import { useEffect, useRef, useState } from 'react';
import type { Card } from '../types';

/** 完了したカードを、非表示にする前に表示しておく時間（ミリ秒）。カードの CSS のアニメーションと合わせる */
export const LINGER_MS = 1500;

/**
 * 「完了済みのカードを隠す」設定のとき、完了になったばかりのカードを少しの間だけ表示し続けるための ID の集合を返す。
 * 完了と同時に合図なく消えると削除されたように見えるため、少し残してから消す。
 * 直接チェックしたカードだけでなく、完了の伝播で完了になった左側のカードも対象にする。
 *
 * @param active 完了済みのカードを隠す設定のときに true
 */
export function useLingeringDoneCards(cards: Card[], active: boolean): ReadonlySet<string> {
  const [prevCards, setPrevCards] = useState(cards);
  const [lingering, setLingering] = useState<ReadonlySet<string>>(() => new Set());
  const timers = useRef(new Map<string, number>());

  // カードが変わったら、未完了 → 完了 になったカードを探す（描画中に前回との差分から状態を更新する）
  if (prevCards !== cards) {
    setPrevCards(cards);
    if (active) {
      const wasUndone = new Set(prevCards.filter(c => !c.done).map(c => c.id));
      const newlyDone = cards.filter(c => c.done && wasUndone.has(c.id)).map(c => c.id);
      if (newlyDone.length > 0) setLingering(prev => new Set([...prev, ...newlyDone]));
    }
  }

  // 一定時間たったら集合から外す（カードごとにタイマーを持つ）
  useEffect(() => {
    const map = timers.current;
    lingering.forEach(id => {
      if (map.has(id)) return;
      map.set(id, window.setTimeout(() => {
        map.delete(id);
        setLingering(prev => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, LINGER_MS));
    });
  }, [lingering]);

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach(t => window.clearTimeout(t));
      map.clear();
    };
  }, []);

  return lingering;
}
