import {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  DEFAULT_DAR_SETTINGS,
  DarSettings,
} from '../types/settings';
import {
  saveSettingsToFirestore,
  subscribeSettings,
} from '../firebase/services';

interface SettingsContextValue {
  settings: DarSettings;
  updateSettings: (next: Omit<DarSettings, 'updatedAt'>) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_DAR_SETTINGS,
  updateSettings: async () => {},
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<DarSettings>(DEFAULT_DAR_SETTINGS);

  useEffect(() => {
    const unsubscribe = subscribeSettings((remoteSettings) => {
      setSettings(remoteSettings);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    document.title = `${settings.darName} | لوحة التحكم`;
  }, [settings.darName]);

  const updateSettings = async (next: Omit<DarSettings, 'updatedAt'>) => {
    await saveSettingsToFirestore(next);
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useDarSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
