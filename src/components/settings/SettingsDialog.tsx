import { useEffect } from 'react';
import type { Board, BoardSettings } from '../../types';
import { boardSettingsOf } from '../../utils/boardSettings';
import { useDisplaySettings, type DisplaySettings } from '../../hooks/useDisplaySettings';
import { CloseIcon } from '../ui/Icons';
import styles from './SettingsDialog.module.css';

interface Props {
  boards: Board[];
  /** 表示中のボード（「このボードの設定」の対象） */
  currentBoard: Board | null;
  onUpdateBoardSettings: (boardId: string, patch: Partial<BoardSettings>) => void;
  onRenameBoard: (boardId: string, name: string) => void;
  onReorderBoards: (orderedIds: string[]) => void;
  onDeleteBoard: (boardId: string) => void;
  onClose: () => void;
}

/** ボード名の最大文字数（列名と同じ） */
const BOARD_NAME_MAX = 40;

interface Option { key: keyof DisplaySettings; label: string; note?: string }

/** ボード固有の設定（PC・スマホ共通。ボードのデータに保存する） */
const BOARD_OPTIONS: { key: keyof BoardSettings; label: string; note?: string }[] = [
  {
    key: 'newestFirst',
    label: '新しいカードを上に表示する',
    note: '列内のカードの並びを上下反転し、「カードを追加」を列名のすぐ下に表示します',
  },
];

const SECTIONS: { title: string; options: Option[] }[] = [
  {
    title: 'ボードの表示',
    options: [
      { key: 'hideDoneCards', label: '完了済みのカードを隠す', note: '完了済みのカードとつながる線を表示しません。進捗バーの数には含めます' },
    ],
  },
  {
    title: 'カードの表示',
    options: [
      { key: 'showCreatedAt',   label: '作成日を表示' },
      { key: 'showCompletedAt', label: '完了日を表示', note: 'オフのときは、完了したカードにも作成日を表示します' },
      { key: 'showCheck',       label: '完了チェックを表示', note: 'オフにすると、カードを手動で完了にできなくなります' },
      {
        key: 'showLinkProgress',
        label: '接続先の進み具合を完了チェックに表示',
        note: '右側に接続先があるカード（手動で完了にできない）の完了チェックを点線にし、接続先の完了した割合を扇形で表示します',
      },
    ],
  },
  {
    title: '入力（PC）',
    options: [
      {
        key: 'enterToContinue',
        label: 'Enter だけで続けてカードを入力する',
        note: 'オフ：Enter で追加して閉じる、Shift+Enter で追加して次を入力。オンにすると入れ替わります',
      },
    ],
  },
  {
    title: '表示の不具合対策',
    options: [
      {
        key: 'svgIcons',
        label: 'アイコンを SVG で表示する',
        note: 'メニュー（…）や閉じる（×）のボタンの記号が表示されないときにオンにしてください',
      },
    ],
  },
];

export function SettingsDialog({
  boards, currentBoard, onUpdateBoardSettings, onRenameBoard, onReorderBoards, onDeleteBoard, onClose,
}: Props) {
  const { settings, updateSetting } = useDisplaySettings();

  // Esc で閉じる
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const moveBoard = (index: number, dir: -1 | 1) => {
    const ids = boards.map(b => b.id);
    const to = index + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    onReorderBoards(ids);
  };

  const confirmDelete = (board: Board) => {
    if (confirm(`ボード「${board.name}」を削除しますか？\nボード内のカード・接続線もすべて削除され、元に戻せません。`)) {
      onDeleteBoard(board.id);
    }
  };

  return (
    <div className={styles.backdrop} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className={styles.header}>
          <h2 id="settings-title" className={styles.title}>設定</h2>
          <button className={styles.close} aria-label="閉じる" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>

        {currentBoard && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>このボードの設定（{currentBoard.name}）</h3>
            {BOARD_OPTIONS.map(({ key, label, note }) => (
              <label key={key} className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.rowLabel}>{label}</span>
                  {note && <span className={styles.rowNote}>{note}</span>}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className={styles.switch}
                  checked={boardSettingsOf(currentBoard)[key]}
                  onChange={(e) => onUpdateBoardSettings(currentBoard.id, { [key]: e.target.checked })}
                />
              </label>
            ))}
            <p className={styles.footnote}>このボードだけの設定です。PC とスマホで共通です。</p>
          </section>
        )}

        {SECTIONS.map(({ title, options }) => (
          <section key={title} className={styles.section}>
            <h3 className={styles.sectionTitle}>{title}</h3>
            {options.map(({ key, label, note }) => (
              <label key={key} className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.rowLabel}>{label}</span>
                  {note && <span className={styles.rowNote}>{note}</span>}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className={styles.switch}
                  checked={settings[key]}
                  onChange={(e) => updateSetting(key, e.target.checked)}
                />
              </label>
            ))}
          </section>
        ))}

        <p className={styles.footnote}>表示・入力の設定はこの端末のブラウザに保存されます。</p>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>ボードの管理</h3>
          {boards.length === 0 && <p className={styles.emptyNote}>ボードがありません</p>}
          {boards.map((b, i) => (
            <div key={b.id} className={styles.boardRow}>
              <input
                // ボード名が外で変わったら入力欄も追従させる
                key={`${b.id}:${b.name}`}
                className={styles.boardName}
                defaultValue={b.name}
                maxLength={BOARD_NAME_MAX}
                aria-label={`ボード「${b.name}」の名前`}
                onBlur={(e) => {
                  const name = e.target.value.trim() || b.name;
                  e.target.value = name;
                  if (name !== b.name) onRenameBoard(b.id, name);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
                  if (e.key === 'Escape') {
                    // ダイアログは閉じずに、入力を元に戻す
                    e.stopPropagation();
                    e.currentTarget.value = b.name;
                    e.currentTarget.blur();
                  }
                }}
              />
              <button
                className={styles.iconBtn}
                aria-label={`「${b.name}」を上へ`}
                disabled={i === 0}
                onClick={() => moveBoard(i, -1)}
              >↑</button>
              <button
                className={styles.iconBtn}
                aria-label={`「${b.name}」を下へ`}
                disabled={i === boards.length - 1}
                onClick={() => moveBoard(i, 1)}
              >↓</button>
              <button
                className={`${styles.iconBtn} ${styles.danger}`}
                aria-label={`「${b.name}」を削除`}
                title="削除"
                onClick={() => confirmDelete(b)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
              </button>
            </div>
          ))}
          {boards.length > 0 && (
            <p className={styles.footnote}>ボード名は入力欄で直接変更できます（Enter で確定）。</p>
          )}
        </section>
      </div>
    </div>
  );
}
