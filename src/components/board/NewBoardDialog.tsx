import { useEffect, useState } from 'react';
import { COLUMN_TEMPLATES } from '../../utils/columnTemplates';
import { CloseIcon } from '../ui/Icons';
import styles from './NewBoardDialog.module.css';

interface Props {
  onCreate: (name: string, columns: readonly string[]) => void;
  onClose: () => void;
}

/** ボード名の最大文字数（設定画面のボード名の変更と同じ） */
const BOARD_NAME_MAX = 40;

/** 新しいボードを作るダイアログ。ボード名を入力し、列名のテンプレートを選ぶ */
export function NewBoardDialog({ onCreate, onClose }: Props) {
  const [name, setName] = useState('');
  const [templateId, setTemplateId] = useState(COLUMN_TEMPLATES[0].id);
  const trimmed = name.trim();

  // Esc で閉じる
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const submit = () => {
    if (!trimmed) return;
    const template = COLUMN_TEMPLATES.find(t => t.id === templateId) ?? COLUMN_TEMPLATES[0];
    onCreate(trimmed, template.columns);
  };

  return (
    <div className={styles.backdrop} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-board-title"
        onSubmit={(e) => { e.preventDefault(); submit(); }}
      >
        <div className={styles.header}>
          <h2 id="new-board-title" className={styles.title}>新しいボード</h2>
          <button type="button" className={styles.close} aria-label="閉じる" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>

        <label className={styles.field}>
          <span className={styles.label}>ボード名</span>
          <input
            className={styles.nameInput}
            value={name}
            maxLength={BOARD_NAME_MAX}
            placeholder="ボード名を入力…"
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              // 日本語入力の変換確定の Enter では作成しない
              if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault();
            }}
          />
        </label>

        <fieldset className={styles.field}>
          <legend className={styles.label}>列名のテンプレート</legend>
          {COLUMN_TEMPLATES.map(t => (
            <label key={t.id} className={`${styles.template} ${t.id === templateId ? styles.templateActive : ''}`}>
              <input
                type="radio"
                name="column-template"
                className={styles.radio}
                checked={t.id === templateId}
                onChange={() => setTemplateId(t.id)}
              />
              <span className={styles.templateText}>
                <span className={styles.templateName}>{t.name}</span>
                <span className={styles.templateCols}>{t.columns.join(' → ')}</span>
              </span>
            </label>
          ))}
          <p className={styles.note}>列名は作成した後も、列見出しで変更できます。</p>
        </fieldset>

        <div className={styles.actions}>
          <button type="button" className={styles.btnCancel} onClick={onClose}>キャンセル</button>
          <button type="submit" className={styles.btnCreate} disabled={!trimmed}>作成</button>
        </div>
      </form>
    </div>
  );
}
