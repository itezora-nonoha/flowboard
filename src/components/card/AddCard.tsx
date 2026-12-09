import { useState } from 'react';
import styles from './AddCard.module.css';

interface Props {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSubmit: (title: string) => void;
}

/** 列下部の「カードを追加」ボタンと、その入力フォーム */
export function AddCard({ open, onOpen, onClose, onSubmit }: Props) {
  const [title, setTitle] = useState('');

  const close = () => { setTitle(''); onClose(); };
  const submit = () => {
    const t = title.trim();
    if (!t) return;
    onSubmit(t);
    close();
  };

  if (!open) {
    return (
      <button className={styles.addBtn} onClick={() => { setTitle(''); onOpen(); }}>
        <span>+</span> カードを追加
      </button>
    );
  }

  return (
    <div className={styles.addForm}>
      <input
        className={styles.addInput}
        autoFocus
        placeholder="タイトルを入力…"
        maxLength={80}
        value={title}
        onChange={e => setTitle(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit();
          if (e.key === 'Escape') close();
        }}
      />
      <div className={styles.addActions}>
        <button className={styles.btnConfirm} onClick={submit}>追加</button>
        <button className={styles.btnCancel} onClick={close}>キャンセル</button>
      </div>
    </div>
  );
}
