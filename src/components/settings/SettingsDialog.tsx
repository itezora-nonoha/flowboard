import { useEffect } from 'react';
import { useDisplaySettings, type DisplaySettings } from '../../hooks/useDisplaySettings';
import styles from './SettingsDialog.module.css';

interface Props {
  onClose: () => void;
}

interface Option { key: keyof DisplaySettings; label: string; note?: string }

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
    ],
  },
];

export function SettingsDialog({ onClose }: Props) {
  const { settings, updateSetting } = useDisplaySettings();

  // Esc で閉じる
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className={styles.backdrop} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className={styles.header}>
          <h2 id="settings-title" className={styles.title}>設定</h2>
          <button className={styles.close} aria-label="閉じる" onClick={onClose}>✕</button>
        </div>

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

        <p className={styles.footnote}>設定はこの端末のブラウザに保存されます。</p>
      </div>
    </div>
  );
}
