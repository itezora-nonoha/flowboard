import { useState, useRef, useEffect } from 'react';
import type { User } from 'firebase/auth';
import type { Board } from '../../types';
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
}

export function TopBar({
  boards, currentBoardId, user, saving,
  onSelectBoard, onAddBoard, onSignOut, onResetDemo,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // メニュー外クリックで閉じる
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className={styles.topbar}>
      <div className={styles.logo}>FlowBoard</div>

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

        {!user && (
          <>
            <span
              className={styles.demoBadge}
              title="Firebase未接続のデモです。データはこのブラウザ内にのみ保存されます。"
            >
              デモモード
            </span>
            {onResetDemo && (
              <button
                className={styles.resetBtn}
                onClick={() => {
                  if (confirm('サンプルデータの状態に戻します。編集内容は失われます。よろしいですか？')) onResetDemo();
                }}
              >
                リセット
              </button>
            )}
          </>
        )}

        {user && (
          <div className={styles.userMenu} ref={menuRef}>
            <button
              className={styles.avatar}
              onClick={() => setMenuOpen(v => !v)}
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
      </div>
    </div>
  );
}
