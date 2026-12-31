import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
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

/** カードを掴んでいる間の挿入位置。beforeId は見た目でその手前（上）に入るカード（列の一番下なら null） */
/** 線を引き始めたガイド丸（どのカードの、どちらの辺か） */
interface LinkFrom {
  cardId: string;
  col: number;
  side: 'left' | 'right';
}

interface DropAt {
  col: number;
  beforeId: string | null;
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
  const [linkFrom, setLinkFrom]     = useState<LinkFrom | null>(null);
  const [cardDragId, setCardDragId] = useState<string | null>(null);
  const [dropAt, setDropAt]         = useState<DropAt | null>(null);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);  // カーソルを当てているカード（接続線の色付け用）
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
  // 画面に描かれている線（両端のカードが表示されているもの）
  const visibleIds   = new Set(visibleCards.map(c => c.id));
  const visibleEdges = board.edges.filter(e => visibleIds.has(e.src) && visibleIds.has(e.tgt));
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
  const handlePortPointerDown = useCallback((cardId: string, col: number, e: React.PointerEvent<HTMLElement>) => {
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
    setLinkFrom({ cardId, col, side: e.currentTarget.dataset.side === 'left' ? 'left' : 'right' });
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
      setLinkFrom(null);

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

    const onCancel = () => { linkSrcRef.current = null; setDragLine(null); setLinkFrom(null); };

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
    setHoverCardId(null);  // ドラッグ中はマウスの出入りが届かないので、色付けをやめておく
  };

  /**
   * マウスの高さから挿入位置を求める。各カードの上下の真ん中より上なら、そのカードの手前に入る。
   * 列の中なら、カードの間・列名のあたり・下の空いた所のどこでも同じ規則で決まる。
   * @returns 見た目でその手前に入るカード（一番下なら null）。位置が変わらないときは undefined
   */
  const dropPositionOf = (e: React.DragEvent<HTMLElement>, colCards: { id: string }[]): string | null | undefined => {
    const id = cardDragId;
    if (!id) return undefined;
    let beforeId: string | null = null;
    // ガイド丸（data-side 付き）を除いた、カード本体を表示順に見る
    for (const el of e.currentTarget.querySelectorAll<HTMLElement>('[data-card-id]:not([data-side])')) {
      const cid = el.dataset.cardId;
      if (!cid || cid === id) continue;  // 掴んでいるカード自身は飛ばす
      const r = el.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) { beforeId = cid; break; }
    }
    // 同じ列で、掴んでいるカードのすぐ下のカードの手前（＝元の位置）なら動かない
    const k = colCards.findIndex(c => c.id === id);
    if (k !== -1 && beforeId === (colCards[k + 1]?.id ?? null)) return undefined;
    return beforeId;
  };

  const handleCardDragOver = (e: React.DragEvent<HTMLElement>, col: number, colCards: { id: string }[]) => {
    if (!cardDragId) return;  // カード以外（ファイルなど）のドラッグは受け付けない
    e.preventDefault();
    const beforeId = dropPositionOf(e, colCards);
    const next = beforeId === undefined ? null : { col, beforeId };
    // dragover は細かく続けて届くので、位置が変わったときだけ描き直す
    setDropAt(prev => (prev?.col === next?.col && prev?.beforeId === next?.beforeId ? prev : next));
  };

  const handleCardDrop = (e: React.DragEvent<HTMLElement>, toCol: number, colCards: { id: string }[]) => {
    e.preventDefault();
    const id = cardDragId;
    const beforeId = dropPositionOf(e, colCards);
    setCardDragId(null);
    setDropAt(null);
    if (!id || beforeId === undefined) return;
    // 新しい順の表示では、見た目の位置をデータ上の位置に変換する
    onMoveCard(id, toCol, newestFirst ? beforeIdForReversed(board.cards, id, toCol, beforeId) : beforeId);
  };

  /**
   * 線を引いている間に見せるガイド丸の辺。引き始めた丸と、その向かい側（隣の列のカードの、こちらを向いた辺）だけ。
   * つなげない所の丸は出さず、どこへ落とせばよいかを分かりやすくする
   */
  const linkShowOf = (cardId: string, col: number): 'left' | 'right' | null => {
    if (!linkFrom) return null;
    if (cardId === linkFrom.cardId) return linkFrom.side;
    const targetCol = linkFrom.side === 'right' ? linkFrom.col + 1 : linkFrom.col - 1;
    if (col !== targetCol) return null;
    return linkFrom.side === 'right' ? 'left' : 'right';
  };

  const dropLine = <div className={styles.dropLine} aria-hidden="true" />;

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
        // 線を引いている間・カードを掴んでいる間は色付けしない
        highlightCardId={isLinking || cardDragId ? null : hoverCardId}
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
              onDragOver={(e) => handleCardDragOver(e, colIdx, colCards)}
              onDragLeave={(e) => {
                // 列の外に出たときだけ消す（列の中の要素どうしの移動でも dragleave は届く）
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDropAt(prev => (prev?.col === colIdx ? null : prev));
                }
              }}
              onDrop={(e) => handleCardDrop(e, colIdx, colCards)}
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
                  <Fragment key={card.id}>
                  {dropAt?.col === colIdx && dropAt.beforeId === card.id && dropLine}
                  <CardItem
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
                    hasLeftCol={colIdx > 0}
                    hasRightCol={colIdx < board.columns.length - 1}
                    linkedLeft={visibleEdges.some(e => e.tgt === card.id)}
                    linkedRight={visibleEdges.some(e => e.src === card.id)}
                    active={hoverCardId === card.id}
                    linkShow={linkShowOf(card.id, colIdx)}
                    onPortPointerDown={(e) => handlePortPointerDown(card.id, colIdx, e)}
                    onHoverChange={(hovering) =>
                      setHoverCardId(prev => (hovering ? card.id : prev === card.id ? null : prev))}
                    onDragStart={(e) => handleCardDragStart(e, card.id)}
                    onDragEnd={() => { setCardDragId(null); setDropAt(null); }}
                  />
                  </Fragment>
                ))}
                {dropAt?.col === colIdx && dropAt.beforeId === null && dropLine}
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
