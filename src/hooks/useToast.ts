import { useCallback, useEffect, useRef, useState } from 'react';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastState {
  message: string;
  action?: ToastAction;
}

/**
 * 画面下部のトースト通知。約 2.4 秒で自動的に消える。
 * 「元に戻す」などのボタンを付けた場合は、押す時間を確保するため約 4 秒表示する。
 */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const hideToast = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, action?: ToastAction) => {
    setToast({ message, action });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), action ? 4000 : 2400);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { toast, showToast, hideToast };
}
