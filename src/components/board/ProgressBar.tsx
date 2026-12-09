import type { Card } from '../../types';
import styles from './ProgressBar.module.css';

/** ボード内の全カードに対する完了数を表示する */
export function ProgressBar({ cards }: { cards: Card[] }) {
  const total = cards.length;
  const done  = cards.filter(c => c.done).length;
  const pct   = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <div className={styles.progress}>
      <div className={styles.row}>
        <span className={styles.label}>進捗</span>
        <span className={styles.value}>{done}/{total} 完了 ({pct}%)</span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label="進捗"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={`${styles.fill} ${total > 0 && done === total ? styles.complete : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
