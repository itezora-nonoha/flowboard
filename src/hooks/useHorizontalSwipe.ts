import { useEffect, useRef, type RefObject } from 'react';

interface Options {
  canPrev: boolean;
  canNext: boolean;
  /** 右へスワイプ（左の列へ） */
  onPrev: () => void;
  /** 左へスワイプ（右の列へ） */
  onNext: () => void;
}

/** この距離を動くまでは、縦スクロールか横スワイプかを判定しない */
const LOCK_DISTANCE = 10;
/** 画面端からのスワイプは iOS の「戻る」操作などと競合するため無視する */
const EDGE_GUARD = 20;
/** 素早く払った場合は短い距離でも切り替える */
const FLICK_MS = 250;
const FLICK_PX = 40;
/** 端の列でそれ以上進めない方向へ引いたときの抵抗 */
const RESISTANCE = 0.25;

/**
 * 横スワイプで前後の列へ切り替える。
 * - area : タッチを受け付ける要素（縦スクロール領域）
 * - pane : スワイプ中に指へ追従させる要素
 * 縦方向の動きが大きい場合は通常の縦スクロールとして扱う。
 */
export function useHorizontalSwipe(
  areaRef: RefObject<HTMLElement | null>,
  paneRef: RefObject<HTMLElement | null>,
  options: Options,
) {
  const optsRef = useRef(options);
  useEffect(() => { optsRef.current = options; });

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;

    let state: 'idle' | 'pending' | 'horizontal' | 'vertical' = 'idle';
    let startX = 0, startY = 0, startT = 0, dx = 0;

    const setOffset = (x: number) => {
      const pane = paneRef.current;
      if (pane) pane.style.transform = x ? `translateX(${x}px)` : '';
    };

    const snapBack = (from: number) => {
      setOffset(0);
      if (from === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      paneRef.current?.animate(
        [{ transform: `translateX(${from}px)` }, { transform: 'none' }],
        { duration: 180, easing: 'ease-out' },
      );
    };

    const onStart = (e: TouchEvent) => {
      state = 'idle';
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      // 文字入力中（列名・カード追加）は、カーソル移動や範囲選択を優先する
      if ((e.target as Element | null)?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (t.clientX < EDGE_GUARD || t.clientX > window.innerWidth - EDGE_GUARD) return;
      startX = t.clientX;
      startY = t.clientY;
      startT = Date.now();
      dx = 0;
      state = 'pending';
    };

    const onMove = (e: TouchEvent) => {
      if (state === 'idle' || state === 'vertical') return;
      if (e.touches.length !== 1) { snapBack(dx); state = 'idle'; return; }
      const t  = e.touches[0];
      const mx = t.clientX - startX;
      const my = t.clientY - startY;

      if (state === 'pending') {
        if (Math.hypot(mx, my) < LOCK_DISTANCE) return;
        if (Math.abs(mx) > Math.abs(my) * 1.2) {
          state = 'horizontal';
        } else {
          state = 'vertical';
          return;
        }
      }

      // 横スワイプ中は縦スクロールさせない
      if (e.cancelable) e.preventDefault();
      const { canPrev, canNext } = optsRef.current;
      const blocked = (mx > 0 && !canPrev) || (mx < 0 && !canNext);
      dx = blocked ? mx * RESISTANCE : mx;
      setOffset(dx);
    };

    const onEnd = () => {
      if (state !== 'horizontal') { state = 'idle'; return; }
      state = 'idle';

      const fast = Date.now() - startT < FLICK_MS && Math.abs(dx) > FLICK_PX;
      const far  = Math.abs(dx) > Math.max(60, area.clientWidth * 0.25);
      const { canPrev, canNext, onPrev, onNext } = optsRef.current;

      if ((fast || far) && dx < 0 && canNext) { setOffset(0); onNext(); return; }
      if ((fast || far) && dx > 0 && canPrev) { setOffset(0); onPrev(); return; }
      snapBack(dx);
    };

    area.addEventListener('touchstart', onStart, { passive: true });
    area.addEventListener('touchmove', onMove, { passive: false });
    area.addEventListener('touchend', onEnd);
    area.addEventListener('touchcancel', onEnd);
    return () => {
      area.removeEventListener('touchstart', onStart);
      area.removeEventListener('touchmove', onMove);
      area.removeEventListener('touchend', onEnd);
      area.removeEventListener('touchcancel', onEnd);
      setOffset(0);
    };
  }, [areaRef, paneRef]);
}
