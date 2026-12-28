import { useEffect, useState, type ReactNode } from 'react';
import type { Board, BoardSettings } from '../../types';
import { boardSettingsOf } from '../../utils/boardSettings';
import { useDisplaySettings, type DisplaySettings } from '../../hooks/useDisplaySettings';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { useBackHandler } from '../../hooks/backNavigation';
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
  { key: 'showCreatedAt',   label: '作成日を表示' },
  { key: 'showCompletedAt', label: '完了日を表示', note: 'オフのときは、完了したカードにも作成日を表示します' },
];

/** 設定画面の区分（PC の左のメニュー・スマホの一覧に、この順で並ぶ） */
type PageId = 'board' | 'display' | 'input' | 'manage' | 'other';

const PAGE_TITLES: Record<PageId, string> = {
  board:   'このボードの設定',
  display: '表示',
  input:   '入力（PC）',
  manage:  'ボードの管理',
  other:   'その他',
};

/** 端末ごとの設定（localStorage に保存する）の項目。区分ごとに並べる */
const DEVICE_OPTIONS: Partial<Record<PageId, Option[]>> = {
  display: [
    { key: 'hideDoneCards', label: '完了済みのカードを隠す', note: '完了済みのカードとつながる線を表示しません。進捗バーの数には含めます' },
    { key: 'showCheck',     label: '完了チェックを表示', note: 'オフにすると、カードを手動で完了にできなくなります' },
    {
      key: 'showLinkProgress',
      label: '接続先の進み具合を完了チェックに表示',
      note: '右側に接続先があるカード（手動で完了にできない）の完了チェックを点線にし、接続先の完了した割合を扇形で表示します',
    },
  ],
  input: [
    {
      key: 'enterToContinue',
      label: 'Enter だけで続けてカードを入力する',
      note: 'オフ：Enter で追加して閉じる、Shift+Enter で追加して次を入力。オンにすると入れ替わります',
    },
  ],
  other: [
    {
      key: 'svgIcons',
      label: 'アイコンを SVG で表示する',
      note: '表示の不具合対策です。メニュー（…）や閉じる（×）のボタンの記号が表示されないときにオンにしてください',
    },
  ],
};

/**
 * 設定画面。区分ごとの二階層にする。
 * PC：左に区分のメニュー、右にその区分の中身。
 * スマホ：最初に区分の一覧を出し、選ぶとその区分の画面に切り替わる（「‹ 戻る」で一覧へ）。
 */
export function SettingsDialog({
  boards, currentBoard, onUpdateBoardSettings, onRenameBoard, onReorderBoards, onDeleteBoard, onClose,
}: Props) {
  const { settings, updateSetting } = useDisplaySettings();
  const isMobile = useIsMobile();

  // 表示中のボードがないときは「このボードの設定」を出さない
  const pages: PageId[] = currentBoard
    ? ['board', 'display', 'input', 'manage', 'other']
    : ['display', 'input', 'manage', 'other'];
  /** 選んだ区分。null はスマホの一覧 */
  const [selected, setSelected] = useState<PageId | null>(null);
  const validSelected = selected && pages.includes(selected) ? selected : null;
  // PC は常にどれかの区分を表示する（未選択なら先頭）
  const page = isMobile ? validSelected : (validSelected ?? pages[0]);

  // スマホで区分の画面を開いているときは、戻る操作で区分の一覧に戻る
  useBackHandler(isMobile && page ? 1 : 0, () => setSelected(null));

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

  const renderSwitch = (
    key: string, label: string, note: string | undefined, checked: boolean, onChange: (value: boolean) => void,
  ) => (
    <label key={key} className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.rowLabel}>{label}</span>
        {note && <span className={styles.rowNote}>{note}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );

  const renderBoardManager = () => (
    <>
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
    </>
  );

  /** 区分の中身 */
  const renderPage = (id: PageId): ReactNode => {
    if (id === 'manage') return renderBoardManager();
    if (id === 'board') {
      if (!currentBoard) return null;
      const boardSettings = boardSettingsOf(currentBoard);
      return (
        <>
          {BOARD_OPTIONS.map(({ key, label, note }) =>
            renderSwitch(key, label, note, boardSettings[key], (value) => onUpdateBoardSettings(currentBoard.id, { [key]: value })),
          )}
          <p className={styles.footnote}>このボードだけの設定です。PC とスマホで共通です。</p>
        </>
      );
    }
    return (
      <>
        {(DEVICE_OPTIONS[id] ?? []).map(({ key, label, note }) =>
          renderSwitch(key, label, note, settings[key], (value) => updateSetting(key, value)),
        )}
        <p className={styles.footnote}>この端末のブラウザに保存されます（PC とスマホで別々の設定です）。</p>
      </>
    );
  };

  const closeButton = (
    <button className={styles.close} aria-label="閉じる" onClick={onClose}>
      <CloseIcon size={16} />
    </button>
  );

  return (
    <div className={styles.backdrop} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className={`${styles.dialog} ${isMobile ? '' : styles.dialogWide}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        {isMobile ? (
          // スマホ：区分の一覧 → 選ぶとその区分の画面に切り替わる
          <>
            <div className={styles.header}>
              {page && (
                <button className={styles.back} onClick={() => setSelected(null)}>‹ 戻る</button>
              )}
              <h2 id="settings-title" className={styles.title}>{page ? PAGE_TITLES[page] : '設定'}</h2>
              {closeButton}
            </div>
            <div className={styles.body}>
              {page ? (
                <>
                  {page === 'board' && currentBoard && <p className={styles.pageSub}>{currentBoard.name}</p>}
                  {renderPage(page)}
                </>
              ) : (
                <ul className={styles.list}>
                  {pages.map(id => (
                    <li key={id}>
                      <button className={styles.listItem} onClick={() => setSelected(id)}>
                        <span className={styles.listLabel}>{PAGE_TITLES[id]}</span>
                        <span className={styles.chevron} aria-hidden="true">›</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          // PC：左に区分のメニュー、右にその区分の中身
          <>
            <div className={styles.header}>
              <h2 id="settings-title" className={styles.title}>設定</h2>
              {closeButton}
            </div>
            <div className={styles.columns}>
              <nav className={styles.nav} aria-label="設定の区分">
                {pages.map(id => (
                  <button
                    key={id}
                    className={`${styles.navItem} ${id === page ? styles.navItemActive : ''}`}
                    aria-current={id === page ? 'page' : undefined}
                    onClick={() => setSelected(id)}
                  >
                    {PAGE_TITLES[id]}
                  </button>
                ))}
              </nav>
              {page && (
                <section className={styles.content}>
                  <h3 className={styles.contentTitle}>{PAGE_TITLES[page]}</h3>
                  {page === 'board' && currentBoard && <p className={styles.pageSub}>{currentBoard.name}</p>}
                  {renderPage(page)}
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
