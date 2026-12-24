import type { Card } from '../../types';
import { cardDateLabel, useDisplaySettings } from '../../hooks/useDisplaySettings';
import styles from './MobileCardItem.module.css';

interface Props {
  card: Card;
  /** 左側の接続元カード */
  sources: Card[];
  /** 右側の接続先カード */
  targets: Card[];
  columns: string[];
  expanded: boolean;
  menuOpen: boolean;
  highlighted: boolean;
  onToggleExpand: () => void;
  onToggleMenu: () => void;
  onToggleDone: () => void;
  onJump: (cardId: string) => void;
  onMove: (toCol: number) => void;
  onDelete: () => void;
  /** 掘り下げモードに入る（このカードを起点にする） */
  onFocus: () => void;
}

export function MobileCardItem({
  card, sources, targets, columns, expanded, menuOpen, highlighted,
  onToggleExpand, onToggleMenu, onToggleDone, onJump, onMove, onDelete, onFocus,
}: Props) {
  const { settings } = useDisplaySettings();
  const dateLabel = cardDateLabel(card, settings);
  const linkCount = sources.length + targets.length;
  const leftCol  = card.col - 1;
  const rightCol = card.col + 1;
  const canDrill = rightCol < columns.length;

  const renderLinks = (label: string, list: Card[]) => list.length > 0 && (
    <div className={styles.linkGroup}>
      <div className={styles.linkLabel}>{label}</div>
      {list.map(c => (
        <button key={c.id} className={styles.link} onClick={() => onJump(c.id)}>
          <span className={`${styles.linkDot} ${c.done ? styles.linkDotDone : ''}`} />
          <span className={`${styles.linkTitle} ${c.done ? styles.linkTitleDone : ''}`}>{c.title}</span>
          <span className={styles.linkCol}>{columns[c.col]}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div
      className={[
        styles.card,
        card.done ? styles.done : '',
        highlighted ? styles.highlighted : '',
        canDrill ? styles.hasDrill : '',
      ].join(' ')}
      data-card-id={card.id}
    >
      <div className={styles.body}>
        <div className={styles.title}>{card.title}</div>
        {dateLabel && <div className={styles.date}>{dateLabel}</div>}
      </div>

      <div className={styles.footer}>
        {linkCount > 0 ? (
          <button className={styles.linkToggle} aria-expanded={expanded} onClick={onToggleExpand}>
            <span className={`${styles.caret} ${expanded ? styles.caretOpen : ''}`}>▶</span>
            接続: {linkCount}件
          </button>
        ) : <span />}

        <div className={styles.actions}>
          {/* 完了チェック（設定で非表示にできる） */}
          {settings.showCheck && (
            <button
              className={`${styles.check} ${card.done ? styles.checked : ''}`}
              aria-label={card.done ? '完了を取り消す' : '完了にする'}
              aria-pressed={card.done}
              onClick={onToggleDone}
            >
              <svg width="12" height="12" viewBox="0 0 10 10">
                <polyline
                  points="1.5,5 4,7.5 8.5,2"
                  stroke="#fff" strokeWidth="1.8" fill="none"
                  strokeLinecap="round" strokeLinejoin="round"
                />
              </svg>
            </button>
          )}

          {/* カードのメニュー（列移動・削除） */}
          <div className={styles.menuWrap} data-card-menu>
            <button className={styles.menuBtn} aria-label="カードのメニュー" aria-expanded={menuOpen} onClick={onToggleMenu}>
              ⋯
            </button>
            {menuOpen && (
              <div className={styles.menu} role="menu">
                <button className={styles.menuItem} role="menuitem" onClick={onFocus}>
                  {canDrill ? '掘り下げる' : '左の列とつなぐ'}
                </button>
                {leftCol >= 0 && (
                  <button className={styles.menuItem} role="menuitem" onClick={() => onMove(leftCol)}>
                    ← 「{columns[leftCol]}」へ移動
                  </button>
                )}
                {rightCol < columns.length && (
                  <button className={styles.menuItem} role="menuitem" onClick={() => onMove(rightCol)}>
                    「{columns[rightCol]}」へ移動 →
                  </button>
                )}
                <button className={`${styles.menuItem} ${styles.menuDanger}`} role="menuitem" onClick={onDelete}>
                  削除
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 掘り下げる「＋」（カードの右端。PC のポートと同じ位置） */}
      {canDrill && (
        <button className={styles.drill} aria-label={`「${card.title}」を掘り下げる`} onClick={onFocus}>
          ＋
        </button>
      )}

      {expanded && linkCount > 0 && (
        <div className={styles.links}>
          {renderLinks('← 接続元（左の列）', sources)}
          {renderLinks('接続先（右の列）→', targets)}
        </div>
      )}
    </div>
  );
}
