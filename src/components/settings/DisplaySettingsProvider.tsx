import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  DisplaySettingsContext, DISPLAY_SETTINGS_STORAGE_KEY, loadDisplaySettings,
  type DisplaySettings, type DisplaySettingsValue,
} from '../../hooks/useDisplaySettings';

/** カードの表示設定を配下に配る。変更は localStorage に保存する */
export function DisplaySettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<DisplaySettings>(loadDisplaySettings);

  useEffect(() => {
    try {
      window.localStorage.setItem(DISPLAY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // プライベートモード等で保存できなくても、表示の切り替え自体は続ける
    }
  }, [settings]);

  const updateSetting = useCallback<DisplaySettingsValue['updateSetting']>((key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  }, []);

  return (
    <DisplaySettingsContext.Provider value={{ settings, updateSetting }}>
      {children}
    </DisplaySettingsContext.Provider>
  );
}
