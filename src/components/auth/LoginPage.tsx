import { useState } from 'react';
import styles from './LoginPage.module.css';

interface Props {
  onSignIn: () => Promise<void>;
  onStartDemo: () => void;
}

export function LoginPage({ onSignIn, onStartDemo }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleSignIn = async () => {
    setLoading(true);
    setError('');
    try {
      await onSignIn();
    } catch {
      setError('ログインに失敗しました。もう一度お試しください。');
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" className={styles.logoMark} />
          FlowBoard
        </div>
        <p className={styles.tagline}>
          つながりが見える、タスク管理ツール
        </p>

        <button
          className={styles.googleBtn}
          onClick={handleSignIn}
          disabled={loading}
        >
          <GoogleIcon />
          {loading ? 'ログイン中…' : 'Googleでログイン'}
        </button>

        {error && <p className={styles.error}>{error}</p>}

        <p className={styles.note}>
          ログインすることで、データがクラウドに安全に保存されます。
        </p>

        <div className={styles.divider}><span>または</span></div>

        <button
          className={styles.demoBtn}
          onClick={onStartDemo}
          disabled={loading}
        >
          ログインせずにデモを試す
        </button>

        <p className={styles.note}>
          デモのデータはこのブラウザ内にのみ保存されます。
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
      <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
    </svg>
  );
}
