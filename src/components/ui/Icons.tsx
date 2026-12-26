import { useDisplaySettings } from '../../hooks/useDisplaySettings';
import styles from './Icons.module.css';

/*
 * ボタンに使う記号のアイコン。
 * 初期値はフォント（Inter）の文字で表示する。環境によって文字が表示されない場合に備え、
 * 設定「アイコンを SVG で表示する」がオンのときは SVG で描いた形に切り替える。
 * 文字は、Google Fonts の Inter に含まれる文字（… U+2026・× U+00D7・+ U+002B）を使う。
 * （⋯ U+22EF・✕ U+2715 は Inter の配信範囲に含まれず、環境によって空白になったため使わない）
 */

interface IconProps {
  /** アイコンの大きさ（px）。文字のときは文字の大きさ、SVG のときは縦横の大きさ */
  size?: number;
}

/** メニュー（三点リーダー） */
export function MenuIcon({ size = 16 }: IconProps) {
  const { settings } = useDisplaySettings();
  if (settings.svgIcons) {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className={styles.svg}>
        <circle cx="3" cy="8" r="1.5" fill="currentColor" />
        <circle cx="8" cy="8" r="1.5" fill="currentColor" />
        <circle cx="13" cy="8" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  return <span className={`${styles.text} ${styles.menu}`} style={{ fontSize: size }} aria-hidden="true">…</span>;
}

/** 閉じる・削除（バツ印） */
export function CloseIcon({ size = 14 }: IconProps) {
  const { settings } = useDisplaySettings();
  if (settings.svgIcons) {
    return (
      <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" className={styles.svg}>
        <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return <span className={`${styles.text} ${styles.close}`} style={{ fontSize: size }} aria-hidden="true">×</span>;
}

/** 追加（プラス） */
export function PlusIcon({ size = 24 }: IconProps) {
  const { settings } = useDisplaySettings();
  if (settings.svgIcons) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={styles.svg}>
        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  return <span className={`${styles.text} ${styles.plus}`} style={{ fontSize: size }} aria-hidden="true">+</span>;
}
