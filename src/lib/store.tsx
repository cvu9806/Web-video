import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { kvGet, kvSet } from './db';
import { DEFAULT_SETTINGS, type Channel, type Project, type Settings, type StyleProfile } from './types';

interface Data {
  channels: Channel[];
  projects: Project[];
  styles: StyleProfile[];
}

interface Store extends Data {
  loaded: boolean;
  settings: Settings;
  setSettings: (s: Partial<Settings>) => void;
  saveChannel: (c: Channel) => void;
  deleteChannel: (id: string) => void;
  addProject: (p: Project) => void;
  updateProject: (id: string, patch: Partial<Project> | ((p: Project) => Partial<Project>)) => void;
  deleteProject: (id: string) => void;
  importData: (d: Data) => void;
  saveStyle: (st: StyleProfile) => void;
  deleteStyle: (id: string) => void;
}

const Ctx = createContext<Store | null>(null);
const SETTINGS_KEY = 'wvs-settings';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>({ channels: [], projects: [], styles: [] });
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettingsState] = useState<Settings>(() => {
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    kvGet<Data>('data').then((d) => {
      if (d) setData({ channels: d.channels || [], projects: d.projects || [], styles: d.styles || [] });
      setLoaded(true);
    });
  }, []);

  const timer = useRef<number>();
  useEffect(() => {
    if (!loaded) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => kvSet('data', data), 300);
  }, [data, loaded]);

  const setSettings = useCallback((s: Partial<Settings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...s };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const store = useMemo<Store>(
    () => ({
      ...data,
      loaded,
      settings,
      setSettings,
      saveChannel: (c) =>
        setData((d) => ({
          ...d,
          channels: d.channels.some((x) => x.id === c.id) ? d.channels.map((x) => (x.id === c.id ? c : x)) : [...d.channels, c],
        })),
      deleteChannel: (id) =>
        setData((d) => ({ ...d, channels: d.channels.filter((c) => c.id !== id), projects: d.projects.filter((p) => p.channelId !== id) })),
      addProject: (p) => setData((d) => ({ ...d, projects: [p, ...d.projects] })),
      updateProject: (id, patch) =>
        setData((d) => ({
          ...d,
          projects: d.projects.map((p) =>
            p.id === id ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch), updatedAt: Date.now() } : p,
          ),
        })),
      deleteProject: (id) => setData((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) })),
      importData: (d) => setData({ channels: d.channels || [], projects: d.projects || [], styles: d.styles || [] }),
      saveStyle: (st) =>
        setData((d) => ({
          ...d,
          styles: d.styles.some((x) => x.id === st.id) ? d.styles.map((x) => (x.id === st.id ? st : x)) : [st, ...d.styles],
        })),
      deleteStyle: (id) =>
        setData((d) => ({
          ...d,
          styles: d.styles.filter((x) => x.id !== id),
          channels: d.channels.map((c) => (c.styleId === id ? { ...c, styleId: undefined } : c)),
          projects: d.projects.map((p) => (p.styleId === id ? { ...p, styleId: undefined } : p)),
        })),
    }),
    [data, loaded, settings, setSettings],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
