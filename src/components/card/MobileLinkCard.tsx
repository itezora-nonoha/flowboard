import type { Card } from '../../types';
import styles from './MobileLinkCard.module.css';

interface Props {
  card: Card;
  /** カードに出す日付の文言（ボード固有の設定で決まる）。表示しない場合は null */
  dateLabel: string | null;
  /** 起点のカードとつながっているか */
  linked: boolean;
  highlighted: boolean;
  onToggle: () => void;
  /** さらに掘り下げる（つながっている右側のカードで、さらに右に列がある場合のみ） */
  onDrill?: () => void;
}

/** 掘り下げモード中のカード。タップで起点カードとの接続を付け外しする */
export function MobileLinkCard({ card, dateLabel, linked, highlighted, onToggle, onDrill }: Props) {
  return (
    <div
      className={[
        styles.card,
        linked ? styles.linked : '',
        card.done ? styles.done : '',
        highlighted ? styles.highlighted : '',
        onDrill ? styles.hasDrill : '',
      ].join(' ')}
      data-card-id={card.id}
    >
      <button className={styles.toggle} aria-pressed={linked} onClick={onToggle}>
        <span className={styles.body}>
          <span className={styles.title}>{card.title}</span>
          {dateLabel && <span className={styles.date}>{dateLabel}</span>}
        </span>
        <span className={styles.state}>{linked ? '✓ 接続中' : '＋ つなぐ'}</span>
      </button>

      {onDrill && (
        <button className={styles.drill} aria-label={`「${card.title}」をさらに掘り下げる`} onClick={onDrill}>
          ＋
        </button>
      )}
    </div>
  );
}
