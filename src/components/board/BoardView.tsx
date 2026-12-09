import { useCallback, useEffect, useRef, useState } from 'react';
import type { BoardLocal } from '../../types';
import { CardItem } from '../card/CardItem';
import { EdgeLayer } from '../edge/EdgeLayer';
import styles from './BoardView.module.css';

interface DragLine {
  sx: number; sy: number;
  ex: number; ey: number;
}

interface Props {
  board: BoardLocal;
  onUpdateColumns: (cols: string[]) => void;
  onAddCard: (col: number, title: string) => void;
  onDeleteCard: (cardId: string) => void;
  onToggleDone: (cardId: string) => void;
  onMoveCard: (cardId: string, toCol: number, beforeId: string | null) => void;
  onAddEdge: (src: string, tgt: string) => Promise<boolean>;
  onDeleteEdge: (edgeId: string) => void;
}

export function BoardView({
  board,
  onUpdateColumns, onAddCard, onDeleteCard, onToggleDone,
  onMoveCard, onAddEdge, onDeleteEdge,
}: Props) {
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const boardRef     = useRef<HTMLDivElement>(null);
  const linkSrcRef   = useRef<string | null>(null);   // 線ドラッグの始点カードID
  const toastTimer   = useRef<number | undefined>(undefined);

  const [dragLine, setDragLine]     = useState<DragLine | null>(null);
  const [cardDragId, setCardDragId] = useState<string | null>(null);
  const [addingCol, setAddingCol]   = useState<number | null>(null);
  const [addTitle, setAddTitle]     = useState('');
  const [toast, setToast]           = useState('');
  const [, forceUpdate]             = useState(0);

  const isLinking = dragLine !== null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // ── レイアウトが変わったら線を描き直す（ウィンドウ幅の変化・フォント読み込み後など） ──
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const redraw = () => forceUpdate(n => n + 1);
    const ro = new ResizeObserver(redraw);
    ro.observe(el);
    document.fonts?.ready.then(redraw);
    return () => ro.disconnect();
  }, []);

  // ── 線のドラッグ開始（ガイド丸からポインタ操作で開始。マウスでもタッチでも動く） ──
  const handlePortPointerDown = useCallback((cardId: string, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const wrap = boardWrapRef.current;
    if (!wrap) return;

    const r  = e.currentTarget.getBoundingClientRect();
    const wr = wrap.getBoundingClientRect();
    const sx = r.left + r.width  / 2 - wr.left + wrap.scrollLeft;
    const sy = r.top  + r.height / 2 - wr.top  + wrap.scrollTop;

    linkSrcRef.current = cardId;
    setDragLine({ sx, sy, ex: sx, ey: sy });
  }, []);

  // ── 線のドラッグ中・ドロップ ──
  useEffect(() => {
    if (!isLinking) return;
    const wrap = boardWrapRef.current;

    const onMove = (e: PointerEvent) => {
      if (!wrap) return;
      const wr = wrap.getBoundingClientRect();
      setDragLine(prev => prev && {
        ...prev,
        ex: e.clientX - wr.left + wrap.scrollLeft,
        ey: e.clientY - wr.top  + wrap.scrollTop,
      });
    };

    const onUp = async (e: PointerEvent) => {
      const srcId = linkSrcRef.current;
      linkSrcRef.current = null;

      const target = document.elementFromPoint(e.clientX, e.clientY);
      setDragLine(null);

      // ガイド丸だけでなく、カード上ならどこにドロップしても接続できる
      const tgtId = target?.closest<HTMLElement>('[data-card-id]')?.dataset.cardId;
      if (!srcId || !tgtId || srcId === tgtId) return;

      const a = board.cards.find(c => c.id === srcId);
      const b = board.cards.find(c => c.id === tgtId);
      if (!a || !b) return;
      if (a.col === b.col) { showToast('同じ列のカード同士はつなげられません'); return; }

      // どちらの辺から引き始めても、左の列 → 右の列の向きに揃えて接続する
      const [from, to] = a.col < b.col ? [a, b] : [b, a];
      const ok = await onAddEdge(from.id, to.id);
      showToast(ok ? '接続しました' : 'すでに接続されています');
    };

    const onCancel = () => { linkSrcRef.current = null; setDragLine(null); };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
    };
  }, [isLinking, board.cards, onAddEdge, showToast]);

  // ── カードのドラッグ＆ドロップ（並び替え・列移動） ──
  const handleCardDragStart = (e: React.DragEvent, cardId: string) => {
    if (linkSrcRef.current) { e.preventDefault(); return; }  // 線ドラッグ中はカードを動かさない
    setCardDragId(cardId);
  };

  const handleCardDrop = (e: React.DragEvent, toCol: number, beforeId: string | null) => {
    e.preventDefault();
    e.stopPropagation();  // カード上のドロップが列側のハンドラにも伝わって二重に動くのを防ぐ
    const id = cardDragId;
    setCardDragId(null);
    if (!id || beforeId === id) return;
    onMoveCard(id, toCol, beforeId);
  };

  // ── カード追加 ──
  const submitAddCard = () => {
    const title = addTitle.trim();
    if (!title || addingCol === null) return;
    onAddCard(addingCol, title);
    setAddTitle('');
    setAddingCol(null);
  };
  const cancelAddCard = () => { setAddingCol(null); setAddTitle(''); };

  return (
    <div
      className={styles.wrap}
      ref={boardWrapRef}
      data-linking={isLinking ? 'true' : undefined}
    >
      <EdgeLayer
        cards={board.cards}
        edges={board.edges}
        dragLine={dragLine}
        boardWrapRef={boardWrapRef}
        boardRef={boardRef}
        onDeleteEdge={onDeleteEdge}
      />

      <div className={styles.board} ref={boardRef}>
        {board.columns.map((colName, colIdx) => {
          const colCards = board.cards.filter(c => c.col === colIdx);

          return (
            <div
              key={colIdx}
              className={styles.column}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleCardDrop(e, colIdx, null)}
            >
              <div className={styles.colHeader}>
                <input
                  className={styles.colTitle}
                  defaultValue={colName}
                  maxLength={40}
                  onBlur={(e) => {
                    const name = e.target.value.trim() || colName;
                    e.target.value = name;
                    if (name === colName) return;
                    const cols = [...board.columns];
                    cols[colIdx] = name;
                    onUpdateColumns(cols);
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                />
                <span className={styles.colCount}>{colCards.length}</span>
              </div>

              <div className={styles.cards}>
                {colCards.map(card => (
                  <CardItem
                    key={card.id}
                    card={card}
                    hasOutEdges={board.edges.some(e => e.src === card.id)}
                    dragging={cardDragId === card.id}
                    onToggleDone={() => {
                      if (board.edges.some(e => e.src === card.id)) {
                        showToast('右側の接続先がすべて完了すると、自動で完了になります');
                        return;
                      }
                      onToggleDone(card.id);
                    }}
                    onDelete={() => {
                      if (confirm(`「${card.title}」を削除しますか？\n関連する接続線も削除されます。`)) {
                        onDeleteCard(card.id);
                      }
                    }}
                    onPortPointerDown={(e) => handlePortPointerDown(card.id, e)}
                    onDragStart={(e) => handleCardDragStart(e, card.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleCardDrop(e, colIdx, card.id)}
                    onDragEnd={() => setCardDragId(null)}
                  />
                ))}
              </div>

              {addingCol === colIdx ? (
                <div className={styles.addForm}>
                  <input
                    className={styles.addInput}
                    autoFocus
                    placeholder="タイトルを入力…"
                    maxLength={80}
                    value={addTitle}
                    onChange={e => setAddTitle(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) submitAddCard();
                      if (e.key === 'Escape') cancelAddCard();
                    }}
                  />
                  <div className={styles.addActions}>
                    <button className={styles.btnConfirm} onClick={submitAddCard}>追加</button>
                    <button className={styles.btnCancel} onClick={cancelAddCard}>キャンセル</button>
                  </div>
                </div>
              ) : (
                <button className={styles.addBtn} onClick={() => { setAddingCol(colIdx); setAddTitle(''); }}>
                  <span>+</span> カードを追加
                </button>
              )}
            </div>
          );
        })}
      </div>

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
