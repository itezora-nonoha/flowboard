import { useCallback, useEffect, useRef, useState } from 'react';

/** 画面下部のトースト通知。約 2.4 秒で自動的に消える */
export function useToast() {
  const [toast, setToast] = useState('');
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(''), 2400);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { toast, showToast };
}
