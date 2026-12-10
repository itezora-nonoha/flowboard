import { Fragment } from 'react';
import type { Card } from '../../types';
import styles from './FocusBar.module.css';

interface Props {
  /** 掘り下げの経路。最後の要素が起点のカード */
  path: Card[];
  sourceCount: number;
  targetCount: number;
  /** 経路上のカード（index 番目）まで戻る */
  onSelect: (index: number) => void;
  onClose: () => void;
}

/** 掘り下げモード中に画面上部へ固定する、起点カードの表示 */
export function FocusBar({ path, sourceCount, targetCount, onSelect, onClose }: Props) {
  const focus = path[path.length - 1];

  return (
    <div className={styles.bar} role="region" aria-label="掘り下げモード">
      {path.length > 1 && (
        <nav className={styles.crumbs} aria-label="掘り下げの経路">
          {path.slice(0, -1).map((c, i) => (
            <Fragment key={c.id}>
              <button className={styles.crumb} onClick={() => onSelect(i)}>{c.title}</button>
              <span className={styles.sep} aria-hidden="true">›</span>
            </Fragment>
          ))}
        </nav>
      )}
      <div className={styles.main}>
        <span className={`${styles.dot} ${focus.done ? styles.dotDone : ''}`} aria-hidden="true" />
        <div className={styles.body}>
          <div className={`${styles.title} ${focus.done ? styles.titleDone : ''}`}>{focus.title}</div>
          <div className={styles.meta}>
            掘り下げ中 · 接続元 {sourceCount}件 · 接続先 {targetCount}件
          </div>
        </div>
        <button className={styles.close} onClick={onClose}>終了</button>
      </div>
    </div>
  );
}
