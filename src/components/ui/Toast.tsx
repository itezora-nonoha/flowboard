import type { ToastState } from '../../hooks/useToast';
import styles from './Toast.module.css';

interface Props {
  toast: ToastState | null;
  /** ボタンを押した後にトーストを閉じる */
  onClose?: () => void;
}

export function Toast({ toast, onClose }: Props) {
  if (!toast) return null;
  const { message, action } = toast;
  return (
    <div className={`${styles.toast} ${action ? styles.withAction : ''}`} role="status">
      <span>{message}</span>
      {action && (
        <button
          className={styles.action}
          onClick={() => { action.onClick(); onClose?.(); }}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
