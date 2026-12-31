import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Card } from '../../types';
import { useDisplaySettings } from '../../hooks/useDisplaySettings';
import { useBackHandler } from '../../hooks/backNavigation';
import { MenuIcon } from '../ui/Icons';
import { ProgressPie } from '../ui/ProgressPie';
import styles from './CardItem.module.css';

interface Props {
  card: Card;
  /** カードに出す日付の文言（ボード固有の設定で決まる）。表示しない場合は null */
  dateLabel: string | null;
  hasOutEdges: boolean;
  /** 右側の接続先の完了数（接続先がなければ null） */
  linkProgress: { done: number; total: number } | null;
  dragging: boolean;
  /** 完了済みを隠す設定で、完了になったばかり（少し表示してから消す） */
  leaving: boolean;
  onToggleDone: () => void;
  onDelete: () => void;
  /** 左・右に隣の列があるか。ない側（1列目の左・最後の列の右）には、つなぐ相手がいないのでガイド丸を出さない */
  hasLeftCol: boolean;
  hasRightCol: boolean;
  /** 左・右に表示中の線がつながっているか（ガイド丸を常に出す端末では、その側の丸を見えなくする） */
  linkedLeft: boolean;
  linkedRight: boolean;
  /** カーソルを当てている（タッチ端末ではタップした）カード。見えなくしたガイド丸も見せる */
  active: boolean;
  /** 線を引いている間に見せるガイド丸の辺（引き始めた丸と、つなげる相手の向かい側の丸）。ほかの丸は隠す */
  linkShow: 'left' | 'right' | null;
  onPortPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  /** カーソルが乗った・離れた（接続線の色付けに使う） */
  onHoverChange: (hovering: boolean) => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

/** メニューの表示位置（画面基準）。ボタンの下に出し、画面の下端に近ければ上に出す */
type MenuPos = { right: number } & ({ top: number } | { bottom: number });
const MENU_HEIGHT_ESTIMATE = 60;

export function CardItem({
  card, dateLabel, hasOutEdges, linkProgress, dragging, leaving,
  hasLeftCol, hasRightCol, linkedLeft, linkedRight, active, linkShow,
  onToggleDone, onDelete, onPortPointerDown, onHoverChange,
  onDragStart, onDragEnd,
}: Props) {
  const { settings } = useDisplaySettings();
  // 手動で完了にできない未完了のカードは、点線の枠と接続先の完了割合の扇形で示す（設定で以前の見た目に戻せる）
  const locked = settings.showLinkProgress && linkProgress !== null && !card.done;

  // ── カードのメニュー（…） ──
  // 完了済みのカードは半透明で、後ろのカードに重なることもあるため、メニューは body 直下に出す
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const menuRef    = useRef<HTMLDivElement>(null);
  // 戻る操作でメニューを閉じる
  useBackHandler(menuPos ? 1 : 0, () => setMenuPos(null));

  useEffect(() => {
    if (!menuPos) return;
    const close = () => setMenuPos(null);
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || menuBtnRef.current?.contains(t)) return;
      close();
    };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    // スクロール・リサイズでボタンの位置がずれるので閉じる
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menuPos]);

  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (menuPos) { setMenuPos(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const right = window.innerWidth - r.right;
    setMenuPos(r.bottom + 4 + MENU_HEIGHT_ESTIMATE > window.innerHeight
      ? { right, bottom: window.innerHeight - r.top + 4 }
      : { right, top: r.bottom + 4 });
  };

  return (
    <div
      className={`${styles.card} ${card.done ? styles.done : ''} ${dragging ? styles.dragging : ''} ${leaving ? styles.leaving : ''} ${active ? styles.active : ''}`}
      data-card-id={card.id}
      draggable
      onDragStart={(e) => {
        // Firefox はデータがセットされていないとドラッグが始まらない
        e.dataTransfer.setData('text/plain', card.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart(e);
      }}
      onDragEnd={onDragEnd}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      {/* 右上：完了チェック・メニュー（スマホのカードと同じ並び） */}
      <div className={styles.actions}>
        {/* 完了チェック（設定で非表示にできる） */}
        {settings.showCheck && (
          <button
            className={`${styles.check} ${card.done ? styles.checked : ''} ${locked ? styles.locked : ''}`}
            title={
              hasOutEdges
                ? `右側の接続先がすべて完了すると自動的に完了になります${linkProgress ? `（${linkProgress.done}/${linkProgress.total} 完了）` : ''}`
                : card.done ? '完了を取り消す' : '完了にする'
            }
            aria-label={
              locked && linkProgress
                ? `接続先 ${linkProgress.total} 件中 ${linkProgress.done} 件完了。すべて完了すると自動で完了になります`
                : card.done ? '完了を取り消す' : '完了にする'
            }
            aria-pressed={card.done}
            onClick={(e) => { e.stopPropagation(); onToggleDone(); }}
          >
            {locked && linkProgress && (
              <ProgressPie className={styles.pie} done={linkProgress.done} total={linkProgress.total} />
            )}
            <svg width="10" height="10" viewBox="0 0 10 10">
              <polyline
                points="1.5,5 4,7.5 8.5,2"
                stroke="#fff" strokeWidth="1.8" fill="none"
                strokeLinecap="round" strokeLinejoin="round"
              />
            </svg>
          </button>
        )}

        <button
          ref={menuBtnRef}
          className={`${styles.menuBtn} ${menuPos ? styles.menuBtnOpen : ''}`}
          title="カードのメニュー"
          aria-label="カードのメニュー"
          aria-haspopup="menu"
          aria-expanded={menuPos !== null}
          onClick={toggleMenu}
        >
          <MenuIcon size={16} />
        </button>
      </div>

      <div className={styles.title}>{card.title}</div>
      {dateLabel && <div className={styles.date}>{dateLabel}</div>}

      {menuPos && createPortal(
        <div ref={menuRef} className={styles.menu} role="menu" style={menuPos}>
          <button
            className={`${styles.menuItem} ${styles.menuDanger}`}
            role="menuitem"
            onClick={(e) => { e.stopPropagation(); setMenuPos(null); onDelete(); }}
          >
            削除
          </button>
        </div>,
        document.body,
      )}

      {/* 接続ガイド丸（左・右）。隣の列がない側には出さない（その側に線がつくことはない） */}
      {hasLeftCol && (
        <div
          className={`${styles.port} ${styles.portLeft} ${linkedLeft ? styles.quiet : ''} ${linkShow === 'left' ? styles.linkShow : ''}`}
          data-card-id={card.id}
          data-side="left"
          onPointerDown={onPortPointerDown}
        />
      )}
      {hasRightCol && (
        <div
          className={`${styles.port} ${styles.portRight} ${linkedRight ? styles.quiet : ''} ${linkShow === 'right' ? styles.linkShow : ''}`}
          data-card-id={card.id}
          data-side="right"
          onPointerDown={onPortPointerDown}
        />
      )}
    </div>
  );
}
