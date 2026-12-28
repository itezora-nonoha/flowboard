import { useCallback, useEffect, useRef, useState } from 'react';
import type { BoardLocal } from '../../types';
import { useToast } from '../../hooks/useToast';
import { isCardVisible, useDisplaySettings } from '../../hooks/useDisplaySettings';
import { useLingeringDoneCards } from '../../hooks/useLingeringDoneCards';
import { useBackHandler } from '../../hooks/backNavigation';
import { AddCard } from '../card/AddCard';
import { CardItem } from '../card/CardItem';
import { EdgeLayer } from '../edge/EdgeLayer';
import { Toast } from '../ui/Toast';
import { beforeIdForReversed, isAdjacentCol } from '../../utils/cardOps';
import { boardSettingsOf, cardDateLabel } from '../../utils/boardSettings';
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

  const [dragLine, setDragLine]     = useState<DragLine | null>(null);
  const [cardDragId, setCardDragId] = useState<string | null>(null);
  const [addingCol, setAddingCol]   = useState<number | null>(null);
  const [, forceUpdate]             = useState(0);
  // 戻る操作でカード追加の入力欄を閉じる
  useBackHandler(addingCol !== null ? 1 : 0, () => setAddingCol(null));
  const { toast, showToast, hideToast } = useToast();
  const { settings }                = useDisplaySettings();

  // 「完了済みのカードを隠す」設定のときは、完了済みのカードを描画しない（線も描かれなくなる）。
  // ただし完了になったばかりのカードは、少しの間だけ表示してから消す
  const lingering    = useLingeringDoneCards(board.cards, settings.hideDoneCards);
  const visibleCards = board.cards.filter(c => isCardVisible(c, settings) || lingering.has(c.id));
  // ボード固有の設定「新しいカードを上に表示する」：列内の並びを上下反転し、「カードを追加」を列名のすぐ下に出す
  const boardSettings = boardSettingsOf(board);
  const { newestFirst } = boardSettings;

  /** 右側の接続先の完了数（隠しているカードも数える）。接続先がなければ null */
  const linkProgressOf = (cardId: string) => {
    const targets = board.edges
      .filter(e => e.src === cardId)
      .map(e => board.cards.find(c => c.id === e.tgt))
      .filter(c => c !== undefined);
    return targets.length > 0 ? { done: targets.filter(c => c.done).length, total: targets.length } : null;
  };

  // 「元に戻す」はトーストが出た後に押されるので、その時点の最新の関数を呼ぶ
  const toggleDoneRef = useRef(onToggleDone);
  useEffect(() => { toggleDoneRef.current = onToggleDone; });

  const isLinking = dragLine !== null;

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
      if (!isAdjacentCol(a.col, b.col)) { showToast('隣り合う列のカードとだけつなげられます'); return; }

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

  /** @param targetId ドロップ先のカード（列の空いている所なら null） */
  const handleCardDrop = (e: React.DragEvent, toCol: number, targetId: string | null) => {
    e.preventDefault();
    e.stopPropagation();  // カード上のドロップが列側のハンドラにも伝わって二重に動くのを防ぐ
    const id = cardDragId;
    setCardDragId(null);
    if (!id || targetId === id) return;
    // 通常はドロップ先のカードの手前（列の空いている所なら末尾）。新しい順の表示では見た目どおりの位置に変換する
    onMoveCard(id, toCol, newestFirst ? beforeIdForReversed(board.cards, id, toCol, targetId) : targetId);
  };

  return (
    <div
      className={styles.wrap}
      ref={boardWrapRef}
      data-linking={isLinking ? 'true' : undefined}
    >
      <EdgeLayer
        cards={visibleCards}
        edges={board.edges}
        dragLine={dragLine}
        boardWrapRef={boardWrapRef}
        boardRef={boardRef}
        onDeleteEdge={onDeleteEdge}
      />

      <div className={styles.board} ref={boardRef}>
        {board.columns.map((colName, colIdx) => {
          const colCardsAsc = visibleCards.filter(c => c.col === colIdx);
          const colCards    = newestFirst ? [...colCardsAsc].reverse() : colCardsAsc;
          const hiddenCount = board.cards.filter(c => c.col === colIdx).length - colCards.length;
          const addCard = (
            <AddCard
              open={addingCol === colIdx}
              onOpen={() => setAddingCol(colIdx)}
              onClose={() => setAddingCol(null)}
              onSubmit={(title) => onAddCard(colIdx, title)}
              continueKey={settings.enterToContinue ? 'enter' : 'shift-enter'}
            />
          );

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
                <span
                  className={styles.colCount}
                  title={hiddenCount > 0 ? `完了済みのカード ${hiddenCount} 枚を非表示にしています` : undefined}
                >
                  {colCards.length}
                </span>
              </div>

              {newestFirst && <div className={styles.addTop}>{addCard}</div>}

              <div className={styles.cards}>
                {colCards.map(card => (
                  <CardItem
                    key={card.id}
                    card={card}
                    dateLabel={cardDateLabel(card, boardSettings)}
                    hasOutEdges={board.edges.some(e => e.src === card.id)}
                    linkProgress={linkProgressOf(card.id)}
                    dragging={cardDragId === card.id}
                    leaving={settings.hideDoneCards && card.done && lingering.has(card.id)}
                    onToggleDone={() => {
                      if (board.edges.some(e => e.src === card.id)) {
                        showToast('右側の接続先がすべて完了すると、自動で完了になります');
                        return;
                      }
                      onToggleDone(card.id);
                      if (settings.hideDoneCards && !card.done) {
                        showToast('完了にしました（完了済みのカードは非表示になります）', {
                          label: '元に戻す',
                          onClick: () => toggleDoneRef.current(card.id),
                        });
                      }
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

              {!newestFirst && addCard}
            </div>
          );
        })}
      </div>

      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
