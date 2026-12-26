import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Card } from '../../types';
import { cardDateLabel, useDisplaySettings } from '../../hooks/useDisplaySettings';
import styles from './CardItem.module.css';

interface Props {
  card: Card;
  hasOutEdges: boolean;
  dragging: boolean;
  /** 完了済みを隠す設定で、完了になったばかり（少し表示してから消す） */
  leaving: boolean;
  onToggleDone: () => void;
  onDelete: () => void;
  onPortPointerDown: (e: React.PointerEvent) => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

/** メニューの表示位置（画面基準）。ボタンの下に出し、画面の下端に近ければ上に出す */
type MenuPos = { right: number } & ({ top: number } | { bottom: number });
const MENU_HEIGHT_ESTIMATE = 60;

export function CardItem({
  card, hasOutEdges, dragging, leaving,
  onToggleDone, onDelete, onPortPointerDown,
  onDragStart, onDragOver, onDrop, onDragEnd,
}: Props) {
  const { settings } = useDisplaySettings();
  const dateLabel = cardDateLabel(card, settings);

  // ── カードのメニュー（⋯） ──
  // 完了済みのカードは半透明で、後ろのカードに重なることもあるため、メニューは body 直下に出す
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const menuRef    = useRef<HTMLDivElement>(null);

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
      className={`${styles.card} ${card.done ? styles.done : ''} ${dragging ? styles.dragging : ''} ${leaving ? styles.leaving : ''}`}
      data-card-id={card.id}
      draggable
      onDragStart={(e) => {
        // Firefox はデータがセットされていないとドラッグが始まらない
        e.dataTransfer.setData('text/plain', card.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart(e);
      }}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      {/* 右上：完了チェック・メニュー（スマホのカードと同じ並び） */}
      <div className={styles.actions}>
        {/* 完了チェック（設定で非表示にできる） */}
        {settings.showCheck && (
          <button
            className={`${styles.check} ${card.done ? styles.checked : ''}`}
            title={
              hasOutEdges
                ? '右側の接続先がすべて完了すると自動的に完了になります'
                : card.done ? '完了を取り消す' : '完了にする'
            }
            aria-label={card.done ? '完了を取り消す' : '完了にする'}
            aria-pressed={card.done}
            onClick={(e) => { e.stopPropagation(); onToggleDone(); }}
          >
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
          {/* 記号の文字（⋯）は環境によってフォントに字形がなく表示されないため、SVG で描く */}
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="3" cy="8" r="1.5" fill="currentColor" />
            <circle cx="8" cy="8" r="1.5" fill="currentColor" />
            <circle cx="13" cy="8" r="1.5" fill="currentColor" />
          </svg>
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

      {/* 接続ガイド丸（左・右） */}
      <div
        className={`${styles.port} ${styles.portLeft}`}
        data-card-id={card.id}
        data-side="left"
        onPointerDown={onPortPointerDown}
      />
      <div
        className={`${styles.port} ${styles.portRight}`}
        data-card-id={card.id}
        data-side="right"
        onPointerDown={onPortPointerDown}
      />
    </div>
  );
}
