import { useState } from 'react';
import { demoData } from '../lib/demo';
import { useStore } from '../lib/store';
import { STATUS_LABEL, type Status } from '../lib/types';
import { ChannelForm, go } from './Channels';

const COLS: Status[] = ['idea', 'research', 'script', 'storyboard', 'video', 'published'];

export function Dashboard() {
  const { channels, projects, styles, saveChannel, addProject, saveStyle, settings } = useStore();
  const [form, setForm] = useState(false);
  const chName = (id: string) => channels.find((c) => c.id === id)?.name || '';
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = projects
    .filter((p) => p.publishDate && p.publishDate >= today && p.status !== 'published')
    .sort((a, b) => a.publishDate.localeCompare(b.publishDate))
    .slice(0, 8);

  const loadDemo = () => {
    const { channel, project, style } = demoData();
    saveStyle(style);
    saveChannel(channel);
    addProject(project);
    go('/project/' + project.id);
  };

  return (
    <div>
      <div className="page-head">
        <h1>Tổng quan</h1>
        <div className="row gap">
          <button className="ghost" onClick={loadDemo}>✨ Tải dự án mẫu</button>
          <button className="primary" onClick={() => setForm(true)}>＋ Thêm kênh</button>
        </div>
      </div>

      {!settings.apiKey && (
        <div className="notice warn">
          🔑 Chưa có API key Gemini. Lấy key miễn phí tại <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a> rồi dán vào <a href="#/settings">Cài đặt</a>. Bạn vẫn có thể bấm “Tải dự án mẫu” để thử bộ dựng video 2D.
        </div>
      )}

      <div className="stats">
        <div className="stat"><b>{channels.length}</b><span>Kênh</span></div>
        <div className="stat"><b>{projects.length}</b><span>Video</span></div>
        <div className="stat"><b>{projects.filter((p) => p.status !== 'published').length}</b><span>Đang làm</span></div>
        <div className="stat"><b>{projects.filter((p) => p.status === 'published').length}</b><span>Đã đăng</span></div>
        <div className="stat click" onClick={() => go('/styles')}><b>{styles.length}</b><span>Phong cách mẫu</span></div>
      </div>

      <h2>Quy trình sản xuất</h2>
      <div className="kanban">
        {COLS.map((s) => {
          const list = projects.filter((p) => p.status === s);
          return (
            <div key={s} className="col">
              <div className="col-head"><span className={`status s-${s}`}>{STATUS_LABEL[s]}</span><span className="muted">{list.length}</span></div>
              {list.map((p) => (
                <div key={p.id} className="kcard click" onClick={() => go('/project/' + p.id)}>
                  <b>{p.title}</b>
                  <small className="muted">{chName(p.channelId)} · {p.aspect}</small>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <h2>Lịch đăng sắp tới</h2>
      {!upcoming.length ? (
        <div className="empty">Chưa có video nào được xếp lịch. Đặt “Ngày đăng” trong từng video.</div>
      ) : (
        <table className="table">
          <tbody>
            {upcoming.map((p) => (
              <tr key={p.id} className="click" onClick={() => go('/project/' + p.id)}>
                <td className="mono">{p.publishDate}</td>
                <td>{p.title}</td>
                <td className="muted">{chName(p.channelId)}</td>
                <td><span className={`status s-${p.status}`}>{STATUS_LABEL[p.status]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {form && <ChannelForm onClose={() => setForm(false)} />}
    </div>
  );
}
