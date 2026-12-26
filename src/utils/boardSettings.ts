import type { Board, BoardSettings } from '../types';

export const DEFAULT_BOARD_SETTINGS: BoardSettings = {
  newestFirst: false,
};

/** ボードの設定を、未設定の項目を既定値で補って返す */
export function boardSettingsOf(board: Pick<Board, 'settings'> | null | undefined): BoardSettings {
  return { ...DEFAULT_BOARD_SETTINGS, ...board?.settings };
}
