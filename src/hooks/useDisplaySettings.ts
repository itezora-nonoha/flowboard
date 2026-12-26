import { createContext, useContext } from 'react';
import type { Card } from '../types';

/** 表示・入力に関する設定（端末ごとに localStorage に保存する） */
export interface DisplaySettings {
  /** カードに作成日を表示する */
  showCreatedAt: boolean;
  /** 完了したカードに完了日を表示する */
  showCompletedAt: boolean;
  /** カードに完了チェックを表示する */
  showCheck: boolean;
  /** 手動で完了にできないカード（右側に接続先がある）の完了チェックを点線にし、接続先の完了割合を扇形で表示する */
  showLinkProgress: boolean;
  /** 完了済みのカード（とそれにつながる接続線）をボードに表示しない */
  hideDoneCards: boolean;
  /** PC のカード追加で、Enter だけで続けて入力する（オフのときは Shift+Enter で続けて入力する） */
  enterToContinue: boolean;
  /** ボタンの記号（… や ×）を、フォントの文字ではなく SVG で描く（文字が表示されない環境向け） */
  svgIcons: boolean;
}

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  showCreatedAt: true,
  showCompletedAt: true,
  showCheck: true,
  showLinkProgress: true,
  hideDoneCards: false,
  enterToContinue: false,
  svgIcons: false,
};

export const DISPLAY_SETTINGS_STORAGE_KEY = 'flowboard-display-settings-v1';

export function loadDisplaySettings(): DisplaySettings {
  try {
    const raw = window.localStorage.getItem(DISPLAY_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_DISPLAY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<DisplaySettings>;
    // 項目が増えても既定値で補えるよう、既定値に上書きする形で読み込む
    const merged = { ...DEFAULT_DISPLAY_SETTINGS };
    for (const key of Object.keys(merged) as (keyof DisplaySettings)[]) {
      if (typeof parsed[key] === 'boolean') merged[key] = parsed[key];
    }
    return merged;
  } catch {
    return DEFAULT_DISPLAY_SETTINGS;
  }
}

export interface DisplaySettingsValue {
  settings: DisplaySettings;
  updateSetting: <K extends keyof DisplaySettings>(key: K, value: DisplaySettings[K]) => void;
}

export const DisplaySettingsContext = createContext<DisplaySettingsValue>({
  settings: DEFAULT_DISPLAY_SETTINGS,
  updateSetting: () => {},
});

export function useDisplaySettings() {
  return useContext(DisplaySettingsContext);
}

/**
 * カードに出す日付の文言。表示しない場合は null。
 * 完了済みで完了日が非表示のときは、作成日の設定に従って作成日を出す。
 */
export function cardDateLabel(card: Card, settings: DisplaySettings): string | null {
  if (card.done && card.completedAt && settings.showCompletedAt) return `完了: ${card.completedAt}`;
  if (settings.showCreatedAt) return `作成: ${card.createdAt}`;
  return null;
}

/** ボードにカードを表示するか（完了済みを隠す設定のときは、完了済みのカードを表示しない） */
export function isCardVisible(card: Card, settings: DisplaySettings): boolean {
  return !(settings.hideDoneCards && card.done);
}
