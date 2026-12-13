import { useState } from 'react';
import { Field, Modal } from '../components/ui';
import { useStore } from '../lib/store';
import { lookFromStyle } from '../lib/ai';
import { PLATFORM_LABEL, STATUS_LABEL, uid, type Channel, type Platform, type Project, type StyleProfile } from '../lib/types';
import { StyleSelect } from './StylesPage';

export const go = (path: string) => (location.hash = '#' + path);

export function newProject(channelId: string, ch?: Channel, style?: StyleProfile): Project {
  const p: Project = {
    id: uid(),
    channelId,
    title: 'Video mới',
    status: 'idea',
    aspect: ch?.platform === 'tiktok' || ch?.platform === 'instagram' ? '9:16' : '16:9',
    targetSeconds: ch?.platform === 'youtube' ? 90 : 45,
    publishDate: '',
    topic: '',
    angle: '',
    scriptNotes: '',
    script: '',
    scenes: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (style) {
    p.styleId = style.id;
    p.aspect = style.aspect;
    p.targetSeconds = Math.min(900, Math.max(15, Math.round(style.durationSec)));
    p.look = lookFromStyle(style);
  }
  return p;
}

const empty = (): Channel => ({
  id: uid(), name: '', platform: 'youtube', url: '', niche: '', audience: '', language: 'Tiếng Việt',
  style: 'Hoạt hình 2D', frequency: '', notes: '', createdAt: Date.now(),
});

export function ChannelForm({ initial, onClose }: { initial?: Channel; onClose: () => void }) {
  const { saveChannel } = useStore();
  const [c, setC] = useState<Channel>(initial || empty());
  const set = (k: keyof Channel) => (e: { target: { value: string } }) => setC({ ...c, [k]: e.target.value });
  return (
    <Modal title={initial ? 'Sửa kênh' : 'Thêm kênh mới'} onClose={onClose}>
      <div className="grid2">
        <Field label="Tên kênh *"><input value={c.name} onChange={set('name')} autoFocus /></Field>
        <Field label="Nền tảng">
          <select value={c.platform} onChange={(e) => setC({ ...c, platform: e.target.value as Platform })}>
            {Object.entries(PLATFORM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Ngách / chủ đề" hint="VD: kể chuyện lịch sử, mẹo tài chính, khoa học cho trẻ em">
          <input value={c.niche} onChange={set('niche')} />
        </Field>
        <Field label="Khán giả mục tiêu"><input value={c.audience} onChange={set('audience')} /></Field>
        <Field label="Ngôn ngữ nội dung"><input value={c.language} onChange={set('language')} /></Field>
        <Field label="Phong cách"><input value={c.style} onChange={set('style')} /></Field>
        <Field label="Tần suất đăng"><input value={c.frequency} onChange={set('frequency')} placeholder="VD: 3 video/tuần" /></Field>
        <Field label="Link kênh"><input value={c.url} onChange={set('url')} placeholder="https://" /></Field>
      </div>
      <Field label="Phong cách mặc định (video mới sẽ theo phong cách này)" hint="Tạo phong cách bằng cách bóc tách video mẫu ở mục Phong cách mẫu.">
        <StyleSelect value={c.styleId} onChange={(styleId) => setC({ ...c, styleId })} />
      </Field>
      <Field label="Ghi chú (đối thủ, giọng văn, điều cần tránh…)"><textarea rows={3} value={c.notes} onChange={set('notes')} /></Field>
      <div className="row end gap">
        <button className="ghost" onClick={onClose}>Huỷ</button>
        <button className="primary" disabled={!c.name.trim()} onClick={() => { saveChannel(c); onClose(); }}>Lưu kênh</button>
      </div>
    </Modal>
  );
}

export function ChannelsPage() {
  const { channels, projects } = useStore();
  const [form, setForm] = useState(false);
  return (
    <div>
      <div className="page-head">
        <h1>Kênh của bạn</h1>
        <button className="primary" onClick={() => setForm(true)}>＋ Thêm kênh</button>
      </div>
      {!channels.length && <div className="empty">Chưa có kênh nào. Thêm kênh đầu tiên để bắt đầu.</div>}
      <div className="cards">
        {channels.map((c) => {
          const ps = projects.filter((p) => p.channelId === c.id);
          return (
            <div key={c.id} className="card click" onClick={() => go('/channel/' + c.id)}>
              <div className="row between">
                <h3>{c.name}</h3>
                <span className={`badge ${c.platform}`}>{PLATFORM_LABEL[c.platform]}</span>
              </div>
              <p className="muted">{c.niche || 'Chưa đặt ngách'}</p>
              <div className="row gap small-text">
                <span>🎞 {ps.length} video</span>
                <span>✅ {ps.filter((p) => p.status === 'published').length} đã đăng</span>
                {c.frequency && <span>🗓 {c.frequency}</span>}
              </div>
            </div>
          );
        })}
      </div>
      {form && <ChannelForm onClose={() => setForm(false)} />}
    </div>
  );
}

export function ChannelPage({ id }: { id: string }) {
  const { channels, projects, addProject, deleteChannel, styles } = useStore();
  const [edit, setEdit] = useState(false);
  const c = channels.find((x) => x.id === id);
  if (!c) return <div className="empty">Không tìm thấy kênh.</div>;
  const ps = projects.filter((p) => p.channelId === id);
  const style = styles.find((x) => x.id === c.styleId);
  return (
    <div>
      <div className="page-head">
        <div>
          <a className="muted" href="#/channels">← Kênh</a>
          <h1>{c.name} <span className={`badge ${c.platform}`}>{PLATFORM_LABEL[c.platform]}</span></h1>
        </div>
        <div className="row gap">
          <button className="ghost" onClick={() => setEdit(true)}>✏️ Sửa</button>
          <button className="ghost danger" onClick={() => { if (confirm(`Xoá kênh "${c.name}" và toàn bộ ${ps.length} video?`)) { deleteChannel(id); go('/channels'); } }}>🗑 Xoá</button>
          <button className="primary" onClick={() => { const p = newProject(id, c, style); addProject(p); go('/project/' + p.id); }}>＋ Video mới</button>
        </div>
      </div>
      <div className="card info-grid">
        <div><b>Ngách</b><span>{c.niche || '—'}</span></div>
        <div><b>Khán giả</b><span>{c.audience || '—'}</span></div>
        <div><b>Ngôn ngữ</b><span>{c.language}</span></div>
        <div><b>Phong cách</b><span>{c.style || '—'}</span></div>
        <div><b>Tần suất</b><span>{c.frequency || '—'}</span></div>
        <div><b>Phong cách mặc định</b><span>{style ? <a href={`#/style/${style.id}`}>{style.name}</a> : '—'}</span></div>
        <div><b>Link</b><span>{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.url}</a> : '—'}</span></div>
      </div>
      <h2>Video ({ps.length})</h2>
      {!ps.length && <div className="empty">Chưa có video. Bấm “Video mới” — bước đầu tiên là nghiên cứu thị trường.</div>}
      <table className="table">
        <thead><tr><th>Tiêu đề</th><th>Trạng thái</th><th>Định dạng</th><th>Lịch đăng</th><th>Cập nhật</th></tr></thead>
        <tbody>
          {ps.map((p) => (
            <tr key={p.id} className="click" onClick={() => go('/project/' + p.id)}>
              <td>{p.title}</td>
              <td><span className={`status s-${p.status}`}>{STATUS_LABEL[p.status]}</span></td>
              <td>{p.aspect} · {p.targetSeconds}s</td>
              <td>{p.publishDate || '—'}</td>
              <td className="muted">{new Date(p.updatedAt).toLocaleString('vi-VN')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && <ChannelForm initial={c} onClose={() => setEdit(false)} />}
    </div>
  );
}
