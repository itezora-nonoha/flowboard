import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { BoardLocal, Card } from '../../types';
import { useHorizontalSwipe } from '../../hooks/useHorizontalSwipe';
import { useToast } from '../../hooks/useToast';
import { isCardVisible, useDisplaySettings } from '../../hooks/useDisplaySettings';
import { useLingeringDoneCards } from '../../hooks/useLingeringDoneCards';
import { useBackHandler } from '../../hooks/backNavigation';
import { isAdjacentCol, orientEdge } from '../../utils/cardOps';
import { boardSettingsOf, cardDateLabel } from '../../utils/boardSettings';
import { AddCard } from '../card/AddCard';
import { MobileCardItem } from '../card/MobileCardItem';
import { MobileLinkCard } from '../card/MobileLinkCard';
import { Toast } from '../ui/Toast';
import { FocusBar } from './FocusBar';
import { PlusIcon } from '../ui/Icons';
import styles from './MobileBoardView.module.css';

interface Props {
  board: BoardLocal;
  onUpdateColumns: (cols: string[]) => void;
  onAddCard: (col: number, title: string) => void;
  onAddLinkedCard: (col: number, title: string, linkTo: string) => void;
  onDeleteCard: (cardId: string) => void;
  onRenameCard: (cardId: string, title: string) => void;
  onToggleDone: (cardId: string) => void;
  onMoveCard: (cardId: string, toCol: number, beforeId: string | null) => void;
  onAddEdge: (src: string, tgt: string) => void;
  onRemoveEdge: (edgeId: string) => void;
  /** 最初に表示する列（戻る操作で前のボードに戻ったとき、離れたときの列を表示する） */
  initialCol?: number;
  /** 表示中の列が変わったときに呼ぶ */
  onActiveColChange?: (col: number) => void;
}

/**
 * スマホ用のボード表示。列を 1 つずつ切り替えて表示する。
 * 線は描画せず、接続はカードの「接続: N件」から一覧で確認する。
 * 接続の付け外し・掘り下げ（つなげながらの連続追加）は「掘り下げモード」で行う。
 */
export function MobileBoardView({
  board, onUpdateColumns, onAddCard, onAddLinkedCard, onDeleteCard, onRenameCard, onToggleDone, onMoveCard,
  onAddEdge, onRemoveEdge, initialCol = 0, onActiveColChange,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabsRef   = useRef<HTMLDivElement>(null);
  const paneRef   = useRef<HTMLDivElement>(null);

  const [activeCol, setActiveCol]   = useState(initialCol);
  /** 戻る操作で戻る先の列（同じボードの中では「1つ前の列」だけを覚える）。掘り下げモード中は覚えない */
  const [backCol, setBackCol]       = useState<number | null>(null);
  const [adding, setAdding]         = useState(false);
  const [expanded, setExpanded]     = useState<ReadonlySet<string>>(new Set());
  const [menuCardId, setMenuCardId] = useState<string | null>(null);
  /** タイトルを編集中のカード（同時に編集できるのは 1 枚だけ） */
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [jump, setJump]             = useState<{ id: string; seq: number } | null>(null);
  /** 掘り下げモードの経路（カードID）。空ならモードではない。最後の要素が起点のカード */
  const [focusPath, setFocusPath]   = useState<string[]>([]);
  const { toast, showToast, hideToast } = useToast();
  const { settings } = useDisplaySettings();

  // 「元に戻す」はトーストが出た後に押されるので、その時点の最新の関数を呼ぶ
  const addEdgeRef = useRef(onAddEdge);
  useEffect(() => { addEdgeRef.current = onAddEdge; });
  const toggleDoneRef = useRef(onToggleDone);
  useEffect(() => { toggleDoneRef.current = onToggleDone; });

  // 完了になったばかりのカードは、隠す設定でも少しの間だけ表示してから消す
  const lingering = useLingeringDoneCards(board.cards, settings.hideDoneCards);

  const colCount = board.columns.length;
  const col      = Math.min(activeCol, colCount - 1);
  const allColCards = board.cards.filter(c => c.col === col);
  // 「完了済みのカードを隠す」設定のときは、完了済みのカードを一覧に出さない
  const visibleAsc  = allColCards.filter(c => isCardVisible(c, settings) || lingering.has(c.id));
  // ボード固有の設定「新しいカードを上に表示する」：並びを上下反転し、「カードを追加」を一覧の先頭に出す
  const boardSettings = boardSettingsOf(board);
  const { newestFirst } = boardSettings;
  const colCards    = newestFirst ? [...visibleAsc].reverse() : visibleAsc;
  const hiddenCount = allColCards.length - colCards.length;

  // ── 掘り下げモード ──
  const path  = focusPath
    .map(id => board.cards.find(c => c.id === id))
    .filter((c): c is Card => c !== undefined);
  const focus = path.length > 0 ? path[path.length - 1] : null;

  /** モード中は、起点カードの隣の列にだけ移動する（つなげるのは隣り合う列どうしだけのため） */
  const navigable = (i: number) => i >= 0 && i < colCount && (!focus || isAdjacentCol(i, focus.col));
  const neighbor  = (dir: 1 | -1) => {
    for (let i = col + dir; i >= 0 && i < colCount; i += dir) if (navigable(i)) return i;
    return null;
  };
  const prevCol = neighbor(-1);
  const nextCol = neighbor(1);

  const switchCol = (next: number | null) => {
    if (next === null || !navigable(next)) return;
    if (!focus && next !== col) setBackCol(col);
    setActiveCol(next);
    setAdding(false);
    setMenuCardId(null);
    setEditingId(null);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  // 横スワイプでも列を切り替えられるようにする
  useHorizontalSwipe(scrollRef, paneRef, {
    canPrev: prevCol !== null,
    canNext: nextCol !== null,
    onPrev: () => switchCol(prevCol),
    onNext: () => switchCol(nextCol),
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

  // 表示中の列を親に知らせる（ボードを切り替えて戻ってきたときに、この列を表示するため）
  useEffect(() => { onActiveColChange?.(col); }, [col, onActiveColChange]);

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
    if (!isCardVisible(target, settings)) {
      showToast('完了済みのカードは非表示にしています（設定で変更できます）');
      return;
    }
    if (!focus && target.col !== col) setBackCol(col);
    setActiveCol(target.col);
    setAdding(false);
    setMenuCardId(null);
    setEditingId(null);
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

  /**
   * 掘り下げモードに入る（経路を指定）。
   * 右に列があれば右の列を開いて入力欄も開く。右端の列のカードなら左の列を開く。
   */
  const openFocus = (newPath: Card[]) => {
    const target = newPath[newPath.length - 1];
    if (!target || colCount < 2) return;
    const hasRight = target.col + 1 < colCount;
    setFocusPath(newPath.map(c => c.id));
    setBackCol(null);
    setActiveCol(hasRight ? target.col + 1 : target.col - 1);
    setAdding(hasRight);
    setMenuCardId(null);
    setEditingId(null);
    hideToast();
    scrollRef.current?.scrollTo({ top: 0 });
  };

  /** モードを終え、最初に起点にしたカードの位置へ戻る */
  const closeFocus = () => {
    const root = path[0];
    setFocusPath([]);
    if (root && isCardVisible(root, settings)) { jumpTo(root.id); return; }
    // 起点のカードが非表示（完了済みを隠す設定）のときは、その列に戻るだけにする
    setAdding(false);
    if (root) setActiveCol(root.col);
  };

  const edgeWithFocus = (c: Card) => focus
    ? board.edges.find(e => (e.src === focus.id && e.tgt === c.id) || (e.src === c.id && e.tgt === focus.id))
    : undefined;

  const toggleLink = (c: Card) => {
    if (!focus) return;
    const edge = edgeWithFocus(c);
    if (edge) {
      onRemoveEdge(edge.id);
      showToast('接続を外しました', {
        label: '元に戻す',
        onClick: () => addEdgeRef.current(edge.src, edge.tgt),
      });
      return;
    }
    const { src } = orientEdge(focus, c);
    const [left, right] = src === focus.id ? [focus, c] : [c, focus];
    onAddEdge(left.id, right.id);
    // 未完了のカードを右側につなぐと、完了済みの左側のカードは未完了に戻る。気づけるように知らせる
    if (left.done && !right.done) showToast(`「${left.title}」を未完了に戻しました`);
  };

  const addLinked = (title: string) => {
    if (!focus) return;
    onAddLinkedCard(col, title, focus.id);
    if (focus.done) showToast(`「${focus.title}」を未完了に戻しました`);
  };

  // 起点カードの接続数
  const sourceCount = focus ? board.edges.filter(e => e.tgt === focus.id).length : 0;
  const targetCount = focus ? board.edges.filter(e => e.src === focus.id).length : 0;
  // モード中に入力欄を出すのは、起点カードより右の列（掘り下げる方向）だけ
  const showAddCard = !focus || col > focus.col;

  // ── 戻る操作：後から開いたものから順に閉じる ──
  // 列を移動していれば、1つ前の列に戻る（その先はボードの切り替えの履歴へ）
  useBackHandler(backCol !== null ? 1 : 0, () => {
    if (backCol === null) return;
    setBackCol(null);
    setActiveCol(backCol);
    setAdding(false);
    setMenuCardId(null);
    setEditingId(null);
    scrollRef.current?.scrollTo({ top: 0 });
  });
  // 掘り下げモードは経路を 1 段ずつさかのぼり、起点まで戻ったらモードを終える
  useBackHandler(path.length, () => {
    if (path.length > 1) openFocus(path.slice(0, -1));
    else closeFocus();
  });
  // 掘り下げモードの入力欄はモードの一部なので、モード中は戻る操作で閉じない（経路をさかのぼる）
  useBackHandler(adding && !focus ? 1 : 0, () => setAdding(false));
  useBackHandler(menuCardId !== null ? 1 : 0, () => setMenuCardId(null));
  useBackHandler(editingId !== null ? 1 : 0, () => setEditingId(null));

  /** フローティングボタン：入力欄を開き、入力欄が見える位置までスクロールする */
  const openAddFromFab = () => {
    setAdding(true);
    setMenuCardId(null);
    setEditingId(null);
    requestAnimationFrame(() => {
      scrollRef.current
        ?.querySelector<HTMLElement>('[data-add-card]')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  };

  // 点線枠の「カードを追加」ボタンは出さず（フローティングボタンで開く）、入力欄を開いているときだけ表示する
  const addCardForm = showAddCard && adding && (
    <AddCard
      // 起点が変わったら入力中の文字を持ち越さない
      key={focus?.id ?? 'normal'}
      open={adding}
      onOpen={() => { setAdding(true); setMenuCardId(null); setEditingId(null); }}
      onClose={() => setAdding(false)}
      onSubmit={(title) => (focus ? addLinked(title) : onAddCard(col, title))}
      keepOpen={focus !== null}
      placeholder={focus ? 'つなげるカードのタイトルを入力…' : undefined}
    />
  );

  return (
    <div className={styles.root}>
      {focus && (
        <FocusBar
          path={path}
          sourceCount={sourceCount}
          targetCount={targetCount}
          onSelect={(i) => openFocus(path.slice(0, i + 1))}
          onClose={closeFocus}
        />
      )}

      {/* 列の切り替え */}
      <div className={styles.tabs} ref={tabsRef} role="tablist">
        {board.columns.map((name, i) => (
          <button
            key={i}
            data-col={i}
            role="tab"
            aria-selected={i === col}
            disabled={!navigable(i)}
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
            disabled={prevCol === null}
            onClick={() => switchCol(prevCol)}
          >‹</button>
          <button
            className={styles.navBtn}
            aria-label="右の列へ"
            disabled={nextCol === null}
            onClick={() => switchCol(nextCol)}
          >›</button>
        </div>

        <div className={styles.pane} ref={paneRef}>
          {newestFirst && addCardForm && <div className={styles.addTop} data-add-card>{addCardForm}</div>}

          <div className={styles.cards}>
            {colCards.length === 0 && !adding && (
              <p className={styles.empty}>
                {hiddenCount > 0
                  ? `完了済みのカード ${hiddenCount} 枚を非表示にしています`
                  : 'この列にはまだカードがありません'}
              </p>
            )}

            {focus ? colCards.map(card => {
              const linked = edgeWithFocus(card) !== undefined;
              // さらに掘り下げられるのは、起点カードの右側につながっていて、さらに右に列があるカード
              const canDrill = linked && card.col > focus.col && card.col + 1 < colCount;
              return (
                <MobileLinkCard
                  key={card.id}
                  card={card}
                  dateLabel={cardDateLabel(card, boardSettings)}
                  linked={linked}
                  highlighted={jump?.id === card.id}
                  onToggle={() => toggleLink(card)}
                  onDrill={canDrill ? () => openFocus([...path, card]) : undefined}
                />
              );
            }) : colCards.map(card => {
              const srcIds = new Set(board.edges.filter(e => e.tgt === card.id).map(e => e.src));
              const tgtIds = new Set(board.edges.filter(e => e.src === card.id).map(e => e.tgt));
              const sources = board.cards.filter(c => srcIds.has(c.id));
              const targets = board.cards.filter(c => tgtIds.has(c.id));

              return (
                <MobileCardItem
                  key={card.id}
                  card={card}
                  dateLabel={cardDateLabel(card, boardSettings)}
                  sources={sources}
                  targets={targets}
                  columns={board.columns}
                  expanded={expanded.has(card.id)}
                  menuOpen={menuCardId === card.id}
                  editing={editingId === card.id}
                  leaving={settings.hideDoneCards && card.done && lingering.has(card.id)}
                  highlighted={jump?.id === card.id}
                  onToggleExpand={() => toggleExpand(card.id)}
                  onToggleMenu={() => setMenuCardId(id => (id === card.id ? null : card.id))}
                  onToggleDone={() => {
                    if (targets.length > 0) {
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
                  onFocus={() => openFocus([card])}
                  onStartEdit={() => {
                    setMenuCardId(null);
                    setAdding(false);
                    setEditingId(card.id);
                  }}
                  onSaveTitle={(title) => {
                    setEditingId(null);
                    if (title !== card.title) onRenameCard(card.id, title);
                  }}
                  onCancelEdit={() => setEditingId(null)}
                />
              );
            })}
          </div>

          {!newestFirst && addCardForm && <div data-add-card>{addCardForm}</div>}
        </div>
      </div>

      {/* カードを追加するフローティングボタン（カードが増えても、スクロールせずに追加を始められる） */}
      {showAddCard && !adding && (
        <button className={styles.fab} aria-label="カードを追加" onClick={openAddFromFab}>
          <PlusIcon size={26} />
        </button>
      )}

      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
