import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { BoardLocal } from '../../types';
import { useHorizontalSwipe } from '../../hooks/useHorizontalSwipe';
import { useToast } from '../../hooks/useToast';
import { AddCard } from '../card/AddCard';
import { MobileCardItem } from '../card/MobileCardItem';
import { Toast } from '../ui/Toast';
import styles from './MobileBoardView.module.css';

interface Props {
  board: BoardLocal;
  onUpdateColumns: (cols: string[]) => void;
  onAddCard: (col: number, title: string) => void;
  onDeleteCard: (cardId: string) => void;
  onToggleDone: (cardId: string) => void;
  onMoveCard: (cardId: string, toCol: number, beforeId: string | null) => void;
}

/**
 * スマホ用のボード表示。列を 1 つずつ切り替えて表示する。
 * 線を引く操作は提供せず、接続はカードの「接続: N件」から一覧で確認する。
 */
export function MobileBoardView({
  board, onUpdateColumns, onAddCard, onDeleteCard, onToggleDone, onMoveCard,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabsRef   = useRef<HTMLDivElement>(null);
  const paneRef   = useRef<HTMLDivElement>(null);

  const [activeCol, setActiveCol]   = useState(0);
  const [adding, setAdding]         = useState(false);
  const [expanded, setExpanded]     = useState<ReadonlySet<string>>(new Set());
  const [menuCardId, setMenuCardId] = useState<string | null>(null);
  const [jump, setJump]             = useState<{ id: string; seq: number } | null>(null);
  const { toast, showToast }        = useToast();

  const colCount = board.columns.length;
  const col      = Math.min(activeCol, colCount - 1);
  const colCards = board.cards.filter(c => c.col === col);

  const switchCol = (next: number) => {
    if (next < 0 || next >= colCount) return;
    setActiveCol(next);
    setAdding(false);
    setMenuCardId(null);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  // 横スワイプでも列を切り替えられるようにする
  useHorizontalSwipe(scrollRef, paneRef, {
    canPrev: col > 0,
    canNext: col < colCount - 1,
    onPrev: () => switchCol(col - 1),
    onNext: () => switchCol(col + 1),
  });

  // 列が切り替わったら、進んだ方向からカードをスライドインさせる
  const prevColRef = useRef(col);
  useLayoutEffect(() => {
    const prev = prevColRef.current;
    prevColRef.current = col;
    if (prev === col || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dir = col > prev ? 1 : -1;
    paneRef.current?.animate(
      [{ transform: `translateX(${dir * 48}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 220, easing: 'cubic-bezier(.2, .8, .2, 1)' },
    );
  }, [col]);

  // 選択中の列のタブが見えるように横スクロールする（列名が長い場合）
  useEffect(() => {
    tabsRef.current
      ?.querySelector<HTMLElement>(`[data-col="${col}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [col]);

  // ── 接続一覧からのジャンプ：列を切り替え、そのカードまでスクロールして強調する ──
  const jumpTo = (cardId: string) => {
    const target = board.cards.find(c => c.id === cardId);
    if (!target) return;
    setActiveCol(target.col);
    setAdding(false);
    setMenuCardId(null);
    setJump(prev => ({ id: cardId, seq: (prev?.seq ?? 0) + 1 }));
  };
  useEffect(() => {
    if (!jump) return;
    scrollRef.current
      ?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(jump.id)}"]`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const t = window.setTimeout(() => setJump(null), 1600);
    return () => window.clearTimeout(t);
  }, [jump]);

  // ── カードのメニューは、メニューの外をタップしたら閉じる ──
  useEffect(() => {
    if (!menuCardId) return;
    const handler = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (!el?.closest(`[data-card-id="${CSS.escape(menuCardId)}"] [data-card-menu]`)) setMenuCardId(null);
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [menuCardId]);

  const toggleExpand = (cardId: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId); else next.add(cardId);
      return next;
    });
  };

  return (
    <div className={styles.root}>
      {/* 列の切り替え */}
      <div className={styles.tabs} ref={tabsRef} role="tablist">
        {board.columns.map((name, i) => (
          <button
            key={i}
            data-col={i}
            role="tab"
            aria-selected={i === col}
            className={`${styles.tab} ${i === col ? styles.tabActive : ''}`}
            onClick={() => switchCol(i)}
          >
            {name}
          </button>
        ))}
      </div>

      <div className={styles.scroll} ref={scrollRef}>
        <div className={styles.colHeader}>
          <input
            key={`${col}:${board.columns[col]}`}
            className={styles.colTitle}
            defaultValue={board.columns[col]}
            maxLength={40}
            aria-label="列名"
            onBlur={(e) => {
              const colName = board.columns[col];
              const name = e.target.value.trim() || colName;
              e.target.value = name;
              if (name === colName) return;
              const cols = [...board.columns];
              cols[col] = name;
              onUpdateColumns(cols);
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          />
          <span className={styles.colCount}>{colCards.length}</span>
          <button
            className={styles.navBtn}
            aria-label="左の列へ"
            disabled={col === 0}
            onClick={() => switchCol(col - 1)}
          >‹</button>
          <button
            className={styles.navBtn}
            aria-label="右の列へ"
            disabled={col === colCount - 1}
            onClick={() => switchCol(col + 1)}
          >›</button>
        </div>

        <div className={styles.pane} ref={paneRef}>
          <div className={styles.cards}>
            {colCards.length === 0 && !adding && (
              <p className={styles.empty}>この列にはまだカードがありません</p>
            )}
            {colCards.map(card => {
              const srcIds = new Set(board.edges.filter(e => e.tgt === card.id).map(e => e.src));
              const tgtIds = new Set(board.edges.filter(e => e.src === card.id).map(e => e.tgt));
              const sources = board.cards.filter(c => srcIds.has(c.id));
              const targets = board.cards.filter(c => tgtIds.has(c.id));

              return (
                <MobileCardItem
                  key={card.id}
                  card={card}
                  sources={sources}
                  targets={targets}
                  columns={board.columns}
                  expanded={expanded.has(card.id)}
                  menuOpen={menuCardId === card.id}
                  highlighted={jump?.id === card.id}
                  onToggleExpand={() => toggleExpand(card.id)}
                  onToggleMenu={() => setMenuCardId(id => (id === card.id ? null : card.id))}
                  onToggleDone={() => {
                    if (targets.length > 0) {
                      showToast('右側の接続先がすべて完了すると、自動で完了になります');
                      return;
                    }
                    onToggleDone(card.id);
                  }}
                  onJump={jumpTo}
                  onMove={(toCol) => {
                    setMenuCardId(null);
                    onMoveCard(card.id, toCol, null);
                    showToast(`「${board.columns[toCol]}」へ移動しました`);
                  }}
                  onDelete={() => {
                    setMenuCardId(null);
                    if (confirm(`「${card.title}」を削除しますか？\n関連する接続線も削除されます。`)) {
                      onDeleteCard(card.id);
                    }
                  }}
                />
              );
            })}
          </div>

          <AddCard
            open={adding}
            onOpen={() => { setAdding(true); setMenuCardId(null); }}
            onClose={() => setAdding(false)}
            onSubmit={(title) => onAddCard(col, title)}
          />
        </div>
      </div>

      <Toast message={toast} />
    </div>
  );
}
