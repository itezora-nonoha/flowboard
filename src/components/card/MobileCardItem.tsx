import { useState } from 'react';
import type { Card } from '../../types';
import { useDisplaySettings } from '../../hooks/useDisplaySettings';
import { MenuIcon } from '../ui/Icons';
import { ProgressPie } from '../ui/ProgressPie';
import styles from './MobileCardItem.module.css';

interface Props {
  card: Card;
  /** カードに出す日付の文言（ボード固有の設定で決まる）。表示しない場合は null */
  dateLabel: string | null;
  /** 左側の接続元カード */
  sources: Card[];
  /** 右側の接続先カード */
  targets: Card[];
  columns: string[];
  expanded: boolean;
  menuOpen: boolean;
  /** タイトルを編集中か */
  editing: boolean;
  /** 完了済みを隠す設定で、完了になったばかり（少し表示してから消す） */
  leaving: boolean;
  highlighted: boolean;
  onToggleExpand: () => void;
  onToggleMenu: () => void;
  onToggleDone: () => void;
  onJump: (cardId: string) => void;
  onMove: (toCol: number) => void;
  onDelete: () => void;
  /** 掘り下げモードに入る（このカードを起点にする） */
  onFocus: () => void;
  onStartEdit: () => void;
  /** 編集したタイトルで確定する（前後の空白は除去済み・空欄では呼ばない） */
  onSaveTitle: (title: string) => void;
  onCancelEdit: () => void;
}

/** カードタイトルの最大文字数（カード追加と同じ） */
const TITLE_MAX = 80;

/** カード内でタイトルを編集する入力欄 */
function TitleEditor({ initial, onSave, onCancel }: {
  initial: string;
  onSave: (title: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const trimmed = value.trim();
  const save = () => { if (trimmed) onSave(trimmed); };

  return (
    <div className={styles.editForm}>
      <textarea
        className={styles.editInput}
        autoFocus
        rows={2}
        maxLength={TITLE_MAX}
        value={value}
        aria-label="カードのタイトル"
        onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
        onChange={(e) => setValue(e.target.value.replace(/\n/g, ''))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); save(); }
          if (e.key === 'Escape') onCancel();
        }}
      />
      <div className={styles.editActions}>
        <button className={styles.editSave} disabled={!trimmed} onClick={save}>保存</button>
        <button className={styles.editCancel} onClick={onCancel}>キャンセル</button>
      </div>
    </div>
  );
}

export function MobileCardItem({
  card, dateLabel, sources, targets, columns, expanded, menuOpen, editing, leaving, highlighted,
  onToggleExpand, onToggleMenu, onToggleDone, onJump, onMove, onDelete, onFocus,
  onStartEdit, onSaveTitle, onCancelEdit,
}: Props) {
  const { settings } = useDisplaySettings();
  // 手動で完了にできない未完了のカードは、点線の枠と接続先の完了割合の扇形で示す（設定で以前の見た目に戻せる）
  const locked = settings.showLinkProgress && targets.length > 0 && !card.done;
  const targetsDone = targets.filter(c => c.done).length;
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
        leaving ? styles.leaving : '',
        canDrill ? styles.hasDrill : '',
      ].join(' ')}
      data-card-id={card.id}
    >
      <div className={styles.body}>
        {editing
          ? <TitleEditor initial={card.title} onSave={onSaveTitle} onCancel={onCancelEdit} />
          : <div className={styles.title}>{card.title}</div>}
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
              className={`${styles.check} ${card.done ? styles.checked : ''} ${locked ? styles.locked : ''}`}
              aria-label={
                locked
                  ? `接続先 ${targets.length} 件中 ${targetsDone} 件完了。すべて完了すると自動で完了になります`
                  : card.done ? '完了を取り消す' : '完了にする'
              }
              aria-pressed={card.done}
              onClick={onToggleDone}
            >
              {locked && <ProgressPie className={styles.pie} done={targetsDone} total={targets.length} />}
              <svg width="12" height="12" viewBox="0 0 10 10">
                <polyline
                  points="1.5,5 4,7.5 8.5,2"
                  stroke="#fff" strokeWidth="1.8" fill="none"
                  strokeLinecap="round" strokeLinejoin="round"
                />
              </svg>
            </button>
          )}

          {/* カードのメニュー（編集・掘り下げ・列移動・削除） */}
          <div className={styles.menuWrap} data-card-menu>
            <button className={styles.menuBtn} aria-label="カードのメニュー" aria-expanded={menuOpen} onClick={onToggleMenu}>
              <MenuIcon size={20} />
            </button>
            {menuOpen && (
              <div className={styles.menu} role="menu">
                <button className={styles.menuItem} role="menuitem" onClick={onStartEdit}>
                  編集
                </button>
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
