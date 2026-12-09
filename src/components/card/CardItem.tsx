import type { Card } from '../../types';
import styles from './CardItem.module.css';

interface Props {
  card: Card;
  hasOutEdges: boolean;
  dragging: boolean;
  onToggleDone: () => void;
  onDelete: () => void;
  onPortPointerDown: (e: React.PointerEvent) => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

export function CardItem({
  card, hasOutEdges, dragging,
  onToggleDone, onDelete, onPortPointerDown,
  onDragStart, onDragOver, onDrop, onDragEnd,
}: Props) {
  return (
    <div
      className={`${styles.card} ${card.done ? styles.done : ''} ${dragging ? styles.dragging : ''}`}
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
      {/* 完了チェック */}
      <div
        className={`${styles.check} ${card.done ? styles.checked : ''}`}
        title={
          hasOutEdges
            ? '右側の接続先がすべて完了すると自動的に完了になります'
            : card.done ? '完了を取り消す' : '完了にする'
        }
        onClick={(e) => { e.stopPropagation(); onToggleDone(); }}
      >
        <svg width="10" height="10" viewBox="0 0 10 10">
          <polyline
            points="1.5,5 4,7.5 8.5,2"
            stroke="#fff" strokeWidth="1.8" fill="none"
            strokeLinecap="round" strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className={styles.title}>{card.title}</div>
      <div className={styles.date}>
        {card.done && card.completedAt ? `完了: ${card.completedAt}` : `作成: ${card.createdAt}`}
      </div>

      {/* 削除ボタン */}
      <button
        className={styles.del}
        title="カードを削除"
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
      >
        ✕
      </button>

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
