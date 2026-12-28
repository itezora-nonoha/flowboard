import { useEffect } from 'react';
import { backNavigation } from '../../hooks/backNavigation';
import { useToast } from '../../hooks/useToast';
import { Toast } from './Toast';

/**
 * 「戻る」操作の仕組みを動かし、戻すものがないときに「もう一度戻ると終了します」を表示する。
 * アプリ全体で 1 つだけ置く。
 */
export function BackNavigationRoot() {
  const { toast, showToast, hideToast } = useToast();

  useEffect(() => {
    backNavigation.start(() => showToast('もう一度戻ると終了します'));
    return () => backNavigation.stop();
  }, [showToast]);

  return <Toast toast={toast} onClose={hideToast} />;
}
