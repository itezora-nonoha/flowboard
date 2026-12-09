import { useCallback, useSyncExternalStore } from 'react';

/** スマホ用レイアウトに切り替える画面幅 */
export const MOBILE_QUERY = '(max-width: 640px)';

/** メディアクエリに一致しているかを返す（画面幅の変化に追従する） */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

export const useIsMobile = () => useMediaQuery(MOBILE_QUERY);
