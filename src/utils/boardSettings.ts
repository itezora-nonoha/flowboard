import type { Board, BoardSettings, Card } from '../types';

export const DEFAULT_BOARD_SETTINGS: BoardSettings = {
  newestFirst: false,
  showCreatedAt: true,
  showCompletedAt: true,
};

/** ボードの設定を、未設定の項目を既定値で補って返す */
export function boardSettingsOf(board: Pick<Board, 'settings'> | null | undefined): BoardSettings {
  return { ...DEFAULT_BOARD_SETTINGS, ...board?.settings };
}

/**
 * カードに出す日付の文言（ボード固有の設定に従う）。表示しない場合は null。
 * 完了済みで完了日が非表示のときは、作成日の設定に従って作成日を出す。
 */
export function cardDateLabel(card: Card, settings: Pick<BoardSettings, 'showCreatedAt' | 'showCompletedAt'>): string | null {
  if (card.done && card.completedAt && settings.showCompletedAt) return `完了: ${card.completedAt}`;
  if (settings.showCreatedAt) return `作成: ${card.createdAt}`;
  return null;
}
