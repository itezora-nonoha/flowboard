import styles from './EmptyState.module.css';

interface LoadingProps { message?: string; }
interface EmptyProps   { onCreateBoard: () => void; }

export function LoadingSpinner({ message = '読み込み中…' }: LoadingProps) {
  return (
    <div className={styles.center}>
      <div className={styles.spinner} />
      <p className={styles.message}>{message}</p>
    </div>
  );
}

export function EmptyBoardState({ onCreateBoard }: EmptyProps) {
  return (
    <div className={styles.center}>
      <div className={styles.icon}>📋</div>
      <p className={styles.title}>ボードがありません</p>
      <p className={styles.sub}>最初のボードを作成して始めましょう</p>
      <button className={styles.btn} onClick={onCreateBoard}>
        ＋ ボードを作成
      </button>
    </div>
  );
}
