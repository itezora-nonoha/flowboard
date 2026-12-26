import { useRef, useState } from 'react';
import styles from './AddCard.module.css';

interface Props {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSubmit: (title: string) => void;
  /** 追加しても入力欄を閉じずに続けて入力できるようにする（掘り下げモード用） */
  keepOpen?: boolean;
  placeholder?: string;
  /**
   * 続けて入力するためのキー（PC 用）。指定すると、このキーで追加したときは入力欄を閉じずに次を入力できる。
   * 'shift-enter'：Shift+Enter で続けて入力（Enter は追加して閉じる）
   * 'enter'      ：Enter で続けて入力（Shift+Enter は追加して閉じる）
   */
  continueKey?: 'shift-enter' | 'enter';
}

/** 列下部の「カードを追加」ボタンと、その入力フォーム */
export function AddCard({
  open, onOpen, onClose, onSubmit, keepOpen = false, placeholder = 'タイトルを入力…', continueKey,
}: Props) {
  const [title, setTitle] = useState('');
  const formRef = useRef<HTMLDivElement>(null);

  const close = () => { setTitle(''); onClose(); };
  /** @param continueInput 追加した後も入力欄を開いたままにする */
  const submit = (continueInput = keepOpen) => {
    const t = title.trim();
    if (!t) return;
    onSubmit(t);
    if (!continueInput) { close(); return; }
    setTitle('');
    // 追加したカードの分だけ入力欄が下にずれるので、見える位置まで追いかける
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  if (!open) {
    return (
      <button className={styles.addBtn} onClick={() => { setTitle(''); onOpen(); }}>
        <span>+</span> カードを追加
      </button>
    );
  }

  return (
    <div className={styles.addForm} ref={formRef}>
      <input
        className={styles.addInput}
        autoFocus
        placeholder={placeholder}
        maxLength={80}
        value={title}
        onChange={e => setTitle(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            if (!continueKey) { submit(); return; }
            e.preventDefault();
            submit(continueKey === 'enter' ? !e.shiftKey : e.shiftKey);
          }
          if (e.key === 'Escape') close();
        }}
      />
      <div className={styles.addActions}>
        <button
          className={styles.btnConfirm}
          // 続けて入力する場合は、ボタンを押しても入力欄のフォーカス（＝スマホのキーボード）を外さない
          onMouseDown={keepOpen ? (e) => e.preventDefault() : undefined}
          onClick={() => submit()}
        >
          追加
        </button>
        <button className={styles.btnCancel} onClick={close}>{keepOpen ? '閉じる' : 'キャンセル'}</button>
        {continueKey && (
          <span className={styles.hint}>
            {continueKey === 'enter' ? 'Enter' : 'Shift+Enter'} で続けて追加
          </span>
        )}
      </div>
    </div>
  );
}
