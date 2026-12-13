import { useEffect, useState } from 'react';
import { useStore } from './lib/store';
import { ChannelPage, ChannelsPage } from './pages/Channels';
import { Dashboard } from './pages/Dashboard';
import { ProjectPage } from './pages/ProjectPage';
import { SettingsPage } from './pages/SettingsPage';
import { StyleDetail, StylesPage } from './pages/StylesPage';

function useRoute() {
  const [hash, setHash] = useState(location.hash || '#/');
  useEffect(() => {
    const f = () => { setHash(location.hash || '#/'); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return hash.slice(1).split('/').filter(Boolean);
}

export function App() {
  const route = useRoute();
  const { loaded, channels, settings } = useStore();
  const [page, id] = route;
  const nav = (href: string, label: string, active: boolean) => (
    <a href={href} className={active ? 'active' : ''}>{label}</a>
  );
  return (
    <div className="app">
      <aside className="side">
        <div className="logo">🎬 Video Studio <span>AI</span></div>
        <nav>
          {nav('#/', '📊 Tổng quan', !page)}
          {nav('#/channels', '📺 Kênh', page === 'channels' || page === 'channel')}
          {channels.map((c) => (
            <a key={c.id} href={`#/channel/${c.id}`} className={`sub ${id === c.id ? 'active' : ''}`}>{c.name}</a>
          ))}
          {nav('#/styles', '🔬 Phong cách mẫu', page === 'styles' || page === 'style')}
          {nav('#/settings', '⚙️ Cài đặt', page === 'settings')}
        </nav>
        <div className="side-foot">
          <span className={`dot ${settings.apiKey ? 'on' : ''}`} /> {settings.apiKey ? 'Đã kết nối Gemini' : 'Chưa có API key'}
          <small>{settings.textModel}</small>
        </div>
      </aside>
      <main className="main">
        {!loaded ? (
          <div className="empty">Đang tải…</div>
        ) : page === 'channels' ? (
          <ChannelsPage />
        ) : page === 'channel' ? (
          <ChannelPage id={id} />
        ) : page === 'project' ? (
          <ProjectPage key={id} id={id} />
        ) : page === 'styles' ? (
          <StylesPage />
        ) : page === 'style' ? (
          <StyleDetail key={id} id={id} />
        ) : page === 'settings' ? (
          <SettingsPage />
        ) : (
          <Dashboard />
        )}
      </main>
    </div>
  );
}
