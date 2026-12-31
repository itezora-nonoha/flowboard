import { useState, useRef, useEffect } from 'react';
import { useBackHandler } from '../../hooks/backNavigation';
import type { User } from 'firebase/auth';
import type { Board } from '../../types';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { useDisplaySettings } from '../../hooks/useDisplaySettings';
import { MenuIcon } from '../ui/Icons';
import styles from './TopBar.module.css';

interface Props {
  boards: Board[];
  currentBoardId: string | null;
  /** null のときはデモモード（ログインなし） */
  user: User | null;
  saving: boolean;
  onSelectBoard: (id: string) => void;
  onAddBoard: () => void;
  onSignOut?: () => void;
  onResetDemo?: () => void;
  /** 指定時はデモ終了（ログイン画面へ戻る）ボタンを出す */
  onExitDemo?: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  boards, currentBoardId, user, saving,
  onSelectBoard, onAddBoard, onSignOut, onResetDemo, onExitDemo, onOpenSettings,
}: Props) {
  const isMobile = useIsMobile();
  const { settings, updateSetting } = useDisplaySettings();
  // どちらのレイアウトで開いたメニューかを覚えておき、PC ⇄ スマホが切り替わったら閉じた扱いにする
  const [openedIn, setOpenedIn] = useState<'mobile' | 'pc' | null>(null);
  const layout   = isMobile ? 'mobile' : 'pc';
  const menuOpen = openedIn === layout;
  const setMenuOpen = (open: boolean) => setOpenedIn(open ? layout : null);
  const menuRef = useRef<HTMLDivElement>(null);
  // 戻る操作でメニューを閉じる
  useBackHandler(menuOpen ? 1 : 0, () => setOpenedIn(null));

  // メニュー外をクリック・タップしたら閉じる
  useEffect(() => {
    const handler = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenedIn(null);
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, []);

  const confirmReset = () => {
    if (confirm('サンプルデータの状態に戻します。編集内容は失われます。よろしいですか？')) onResetDemo?.();
  };

  // ── スマホ：ロゴ・ボード選択・メニュー（ボード追加・リセット・ログアウトなど）──
  if (isMobile) {
    return (
      <div className={`${styles.topbar} ${styles.mobile}`}>
        <div className={styles.logo}>
          <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" className={styles.logoMark} />
          FlowBoard
        </div>

        {saving && <span className={styles.saving}>保存中…</span>}

        {boards.length > 0 && (
          <select
            className={styles.boardSelect}
            aria-label="ボードを選択"
            value={currentBoardId ?? ''}
            onChange={(e) => onSelectBoard(e.target.value)}
          >
            {boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}

        <div className={styles.userMenu} ref={menuRef}>
          <button
            className={styles.menuBtn}
            aria-label="メニュー"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <MenuIcon size={22} />
          </button>

          {menuOpen && (
            <div className={styles.dropdown}>
              {user ? (
                <div className={styles.dropdownUser}>
                  <div className={styles.dropdownName}>{user.displayName}</div>
                  <div className={styles.dropdownEmail}>{user.email}</div>
                </div>
              ) : (
                <div className={styles.dropdownUser}>
                  <span className={styles.demoBadge}>デモモード</span>
                  <div className={styles.dropdownNote}>データはこのブラウザ内にのみ保存されます</div>
                </div>
              )}
              <hr className={styles.dropdownDivider} />
              <button
                className={styles.dropdownItem}
                onClick={() => { setMenuOpen(false); onAddBoard(); }}
              >
                ＋ 新しいボード
              </button>
              <button
                className={styles.dropdownItem}
                onClick={() => { setMenuOpen(false); onOpenSettings(); }}
              >
                設定
              </button>
              {!user && onResetDemo && (
                <button
                  className={styles.dropdownItem}
                  onClick={() => { setMenuOpen(false); confirmReset(); }}
                >
                  サンプルデータに戻す
                </button>
              )}
              {!user && onExitDemo && (
                <button
                  className={styles.dropdownItem}
                  onClick={() => { setMenuOpen(false); onExitDemo(); }}
                >
                  ログイン画面へ戻る
                </button>
              )}
              {user && (
                <button
                  className={styles.dropdownItem}
                  onClick={() => { setMenuOpen(false); onSignOut?.(); }}
                >
                  ログアウト
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.topbar}>
      <div className={styles.logo}>
        <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" className={styles.logoMark} />
        FlowBoard
      </div>

      <div className={styles.tabs}>
        {boards.map(b => (
          <button
            key={b.id}
            className={`${styles.tab} ${b.id === currentBoardId ? styles.active : ''}`}
            onClick={() => onSelectBoard(b.id)}
          >
            {b.name}
          </button>
        ))}
        <button className={styles.tabAdd} onClick={onAddBoard} title="ボードを追加">+</button>
      </div>

      <div className={styles.right}>
        {saving && <span className={styles.saving}>保存中…</span>}

        {/* 設定画面の「完了済みのカードを隠す」をワンタッチで切り替える（オンで表示＝隠す設定のオフ） */}
        {boards.length > 0 && (
          <label className={styles.doneToggle} title="完了済みのカードと、それにつながる線の表示を切り替えます">
            完了カードを表示
            <input
              type="checkbox"
              role="switch"
              className={styles.switch}
              checked={!settings.hideDoneCards}
              onChange={(e) => updateSetting('hideDoneCards', !e.target.checked)}
            />
          </label>
        )}

        {!user && (
          <>
            <span
              className={styles.demoBadge}
              title="ログインなしのデモです。データはこのブラウザ内にのみ保存されます。"
            >
              デモモード
            </span>
            {onResetDemo && (
              <button className={styles.resetBtn} onClick={confirmReset}>
                リセット
              </button>
            )}
            {onExitDemo && (
              <button className={styles.resetBtn} onClick={onExitDemo}>
                ログイン画面へ
              </button>
            )}
          </>
        )}

        {user && (
          <div className={styles.userMenu} ref={menuRef}>
            <button
              className={styles.avatar}
              onClick={() => setMenuOpen(!menuOpen)}
              title={user.displayName ?? 'ユーザーメニュー'}
            >
              {user.photoURL
                ? <img src={user.photoURL} alt="avatar" className={styles.avatarImg} referrerPolicy="no-referrer" />
                : <span className={styles.avatarFallback}>{(user.displayName ?? 'U')[0]}</span>}
            </button>

            {menuOpen && (
              <div className={styles.dropdown}>
                <div className={styles.dropdownUser}>
                  <div className={styles.dropdownName}>{user.displayName}</div>
                  <div className={styles.dropdownEmail}>{user.email}</div>
                </div>
                <hr className={styles.dropdownDivider} />
                <button
                  className={styles.dropdownItem}
                  onClick={() => { setMenuOpen(false); onSignOut?.(); }}
                >
                  ログアウト
                </button>
              </div>
            )}
          </div>
        )}

        <button className={styles.settingsBtn} onClick={onOpenSettings} title="設定" aria-label="設定">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
