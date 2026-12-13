import { useEffect, useRef, useState } from 'react';
import { CopyBtn, Field, TaskStatus, useTask } from '../components/ui';
import { analyzeVideo, lookFromStyle, normalizeScenes, styleGuide } from '../lib/ai';
import { mediaPut } from '../lib/db';
import { buildTimeline, dims, renderFrame } from '../lib/engine';
import { useMediaUrl } from '../lib/media';
import { useStore } from '../lib/store';
import {
  CAPTION_LABEL, SETTING_LABEL, VOICE_DESC, uid, type Scene, type StyleProfile,
} from '../lib/types';
import { captureFrames, youtubeId, type VideoSource } from '../lib/videoInput';
import { go, newProject } from './Channels';

const fmtSec = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;

function StyleThumb({ st, className }: { st: StyleProfile; className?: string }) {
  const url = useMediaUrl(st.thumbId);
  const src = url || st.thumbUrl;
  return src ? <img className={className || 'style-thumb'} src={src} alt="" /> : <div className={`${className || 'style-thumb'} ph`}>🎞</div>;
}

export function StylesPage() {
  const { styles, settings, saveStyle } = useStore();
  const t = useTask();
  const [kind, setKind] = useState<'youtube' | 'file'>('youtube');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('');

  const ready = kind === 'youtube' ? !!youtubeId(url) : !!file;
  const analyze = () =>
    t.run('Đang bóc tách video mẫu…', async () => {
      const src: VideoSource = kind === 'youtube' ? { kind, url } : { kind, file: file! };
      const st = await analyzeVideo(settings, src, notes, setStatus);
      if (src.kind === 'youtube') st.thumbUrl = `https://i.ytimg.com/vi/${youtubeId(src.url)}/hqdefault.jpg`;
      else {
        try {
          const [fr] = await captureFrames(src.file, 1, 640);
          st.thumbId = 'thumb_' + uid();
          await mediaPut(st.thumbId, fr.blob);
        } catch { /* không có thumbnail */ }
      }
      saveStyle(st);
      setStatus('');
      go('/style/' + st.id);
    });

  return (
    <div>
      <div className="page-head"><h1>Phong cách mẫu</h1></div>
      <div className="card">
        <h3>🔬 Bóc tách video mẫu</h3>
        <p className="muted">
          Đưa vào một video bạn muốn học theo (của đối thủ, video viral trong ngách…). Gemini sẽ xem video và bóc tách: hook, cấu trúc theo mốc thời gian,
          nhịp cắt cảnh, giọng văn, bảng màu, nhân vật, kiểu chữ/phụ đề, âm thanh, kỹ thuật giữ chân, lời thoại — rồi lưu thành <b>phong cách</b> để
          tạo video mới tương tự (nội dung mới, không sao chép).
        </p>
        <div className="seg">
          <button className={kind === 'youtube' ? 'active' : ''} onClick={() => setKind('youtube')}>▶️ Link YouTube</button>
          <button className={kind === 'file' ? 'active' : ''} onClick={() => setKind('file')}>📁 File từ máy</button>
        </div>
        {kind === 'youtube' ? (
          <Field label="Link video YouTube (công khai) — hỗ trợ cả Shorts" hint={url && !youtubeId(url) ? '⚠️ Không nhận ra link YouTube' : undefined}>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=… hoặc https://youtube.com/shorts/…" />
          </Field>
        ) : (
          <Field label="File video (MP4, WebM, MOV…)" hint="File ≤14 MB gửi thẳng; file lớn hơn được tải lên Gemini Files API, nếu không được sẽ phân tích bằng khung hình.">
            <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </Field>
        )}
        <Field label="Muốn chú ý điều gì? (tuỳ chọn)">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="VD: cách họ mở đầu và cách chèn chữ; nhân vật chính" />
        </Field>
        <button className="primary" disabled={!ready || !!t.busy} onClick={analyze}>🔬 Bóc tách phong cách</button>
        <TaskStatus busy={t.busy ? status || t.busy : null} error={t.error} />
      </div>

      <h2>Thư viện phong cách ({styles.length})</h2>
      {!styles.length && <div className="empty">Chưa có phong cách nào. Bóc tách một video mẫu ở trên.</div>}
      <div className="cards">
        {styles.map((st) => (
          <div key={st.id} className="card click style-card" onClick={() => go('/style/' + st.id)}>
            <StyleThumb st={st} />
            <h3>{st.name}</h3>
            <p className="muted clamp2">{st.summary}</p>
            <div className="row gap small-text">
              <span>{st.aspect}</span><span>⏱ {fmtSec(st.durationSec)}</span><span>✂️ {st.avgSceneSec.toFixed(1)}s/cảnh</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Khung xem trước giao diện: một cảnh dựng theo bảng màu, nhân vật và kiểu phụ đề của phong cách. */
function StylePreview({ st }: { st: StyleProfile }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const e = st.engine;
    const chars = (e.characters.length ? e.characters : [{ name: 'A', color: e.palette[0] || '#4f7cff', role: '' }]).slice(0, 2);
    const [scene] = normalizeScenes([{
      narration: st.hook.text || st.summary,
      speaker: chars[0].name,
      setting: e.settings[0] || 'abstract',
      colors: e.palette.slice(0, 3),
      characters: chars.map((c, i) => ({ name: c.name, color: c.color, expression: i ? 'surprised' : 'happy', action: i ? 'idle' : 'talk', position: chars.length > 1 ? (i ? 'right' : 'left') : 'center' })),
      props: [{ emoji: '✨', position: 'top', animation: 'float' }],
      overlayText: st.name, overlayStyle: e.overlayStyle === 'bubble' ? 'title' : e.overlayStyle,
      transition: 'none', camera: 'static', imagePrompt: '',
    }]) as Scene[];
    const { W, H } = dims(st.aspect);
    const c = ref.current!;
    c.width = W; c.height = H;
    const tl = buildTimeline([scene], new Map());
    renderFrame(c.getContext('2d')!, W, H, tl, Math.min(tl[0].speech * 0.45, 2.2), { images: new Map(), audio: new Map() }, { captions: true, look: lookFromStyle(st) });
  }, [st]);
  return <canvas ref={ref} className={`style-preview ${st.aspect === '9:16' ? 'portrait' : ''}`} />;
}

export function StyleDetail({ id }: { id: string }) {
  const { styles, channels, saveStyle, deleteStyle, saveChannel, addProject } = useStore();
  const st = styles.find((x) => x.id === id);
  const [chId, setChId] = useState('');
  if (!st) return <div className="empty">Không tìm thấy phong cách.</div>;
  const channelId = chId || channels[0]?.id || '';
  const ch = channels.find((c) => c.id === channelId);

  const createVideo = () => {
    if (!ch) return;
    const p = newProject(ch.id, ch);
    p.styleId = st.id;
    p.aspect = st.aspect;
    p.targetSeconds = Math.min(900, Math.max(15, Math.round(st.durationSec)));
    p.look = lookFromStyle(st);
    p.title = `Video mới theo "${st.name}"`;
    addProject(p);
    go('/project/' + p.id);
  };

  return (
    <div>
      <div className="page-head">
        <div className="grow">
          <a className="muted" href="#/styles">← Phong cách mẫu</a>
          <input className="title-input" value={st.name} onChange={(e) => saveStyle({ ...st, name: e.target.value })} />
          <div className="small-text">
            Nguồn: {st.source.kind === 'youtube' ? <a href={st.source.ref} target="_blank" rel="noreferrer">{st.source.ref}</a> : st.source.ref}
            {st.source.mode === 'frames' && ' · ⚠️ phân tích từ khung hình (không có âm thanh)'}
            {' · '}{new Date(st.createdAt).toLocaleString('vi-VN')}
          </div>
        </div>
        <button className="ghost danger" onClick={() => { if (confirm('Xoá phong cách này?')) { deleteStyle(st.id); go('/styles'); } }}>🗑</button>
      </div>

      <div className="card">
        <h3>🎬 Tạo video theo phong cách này</h3>
        {!channels.length ? (
          <p className="muted">Hãy <a href="#/channels">tạo kênh</a> trước.</p>
        ) : (
          <div className="row wrap gap">
            <select style={{ width: 260 }} value={channelId} onChange={(e) => setChId(e.target.value)}>
              {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="primary" onClick={createVideo}>＋ Video mới theo phong cách</button>
            <button className="ghost" disabled={ch?.styleId === st.id} onClick={() => ch && saveChannel({ ...ch, styleId: st.id })}>
              {ch?.styleId === st.id ? '✓ Là phong cách mặc định của kênh' : '📌 Đặt làm mặc định cho kênh'}
            </button>
          </div>
        )}
        <p className="muted">Video mới sẽ dùng khung hình, độ dài, nhịp cảnh, bảng màu, nhân vật, kiểu phụ đề và giọng đọc gợi ý từ phong cách. Quy trình vẫn bắt đầu bằng nghiên cứu thị trường cho đề tài mới.</p>
      </div>

      <div className="style-top">
        <div className="card">
          <h3>Tổng quan</h3>
          <p>{st.summary}</p>
          <div className="kv">
            <span>Ngách</span><b>{st.niche}</b>
            <span>Khán giả</span><b>{st.audience}</b>
            <span>Ngôn ngữ</span><b>{st.language}</b>
            <span>Khung hình</span><b>{st.aspect}</b>
            <span>Thời lượng</span><b>{fmtSec(st.durationSec)}</b>
            <span>Nhịp cắt</span><b>{st.avgSceneSec.toFixed(1)} giây/cảnh</b>
            <span>Tốc độ nói</span><b>{st.scriptStyle.wordsPerMinute} từ/phút</b>
          </div>
        </div>
        <div className="card">
          <h3>Xem trước giao diện</h3>
          <StylePreview st={st} />
          <div className="small-text">
            Phụ đề: {CAPTION_LABEL[st.engine.captionStyle]} · Giọng gợi ý: {st.engine.voice} ({VOICE_DESC[st.engine.voice]}) · Bối cảnh: {st.engine.settings.map((x) => SETTING_LABEL[x]).join(', ') || '—'}
          </div>
        </div>
      </div>

      <div className="card">
        <h3>🪝 Hook ({st.hook.seconds}s)</h3>
        <blockquote>“{st.hook.text}”</blockquote>
        <p><b>Kỹ thuật:</b> {st.hook.technique}</p>
      </div>

      <div className="card">
        <h3>🧱 Cấu trúc</h3>
        <div className="timeline">
          {st.structure.map((x, i) => (
            <div key={i} className="tl-item">
              <span className="mono">{x.start}–{x.end}</span>
              <b>{x.section}</b>
              <span className="muted">{x.purpose}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid2 cards-2">
        <div className="card">
          <h3>✍️ Lời văn</h3>
          <div className="kv">
            <span>Giọng</span><b>{st.scriptStyle.tone}</b>
            <span>Ngôi kể</span><b>{st.scriptStyle.pointOfView}</b>
            <span>Kiểu câu</span><b>{st.scriptStyle.sentenceStyle}</b>
            <span>CTA</span><b>{st.scriptStyle.ctaStyle}</b>
          </div>
          {st.scriptStyle.catchphrases.length > 0 && <div className="tags">{st.scriptStyle.catchphrases.map((x) => <span key={x}>{x}</span>)}</div>}
        </div>
        <div className="card">
          <h3>🎨 Hình ảnh</h3>
          <div className="swatches">
            {[...new Set([...st.visualStyle.palette, ...st.engine.palette])].filter((c) => /^#/.test(c)).map((c) => (
              <span key={c} style={{ background: c }} title={c}>{c}</span>
            ))}
          </div>
          <div className="kv">
            <span>Phong cách</span><b>{st.visualStyle.artStyle}</b>
            <span>Nhân vật</span><b>{st.visualStyle.characterDesign}</b>
            <span>Nền</span><b>{st.visualStyle.backgrounds}</b>
            <span>Chữ</span><b>{st.visualStyle.textOverlays}</b>
            <span>Phụ đề</span><b>{st.visualStyle.captionStyle}</b>
            <span>Chuyển cảnh</span><b>{st.visualStyle.transitions}</b>
            <span>Máy quay</span><b>{st.visualStyle.cameraMotion}</b>
          </div>
          {st.engine.characters.length > 0 && (
            <div className="row wrap gap">
              {st.engine.characters.map((c) => <span key={c.name} className="chip"><i style={{ background: c.color }} />{c.name} · {c.role}</span>)}
            </div>
          )}
        </div>
        <div className="card">
          <h3>🔊 Âm thanh</h3>
          <div className="kv">
            <span>Giọng</span><b>{st.audioStyle.voice}</b>
            <span>Nhạc</span><b>{st.audioStyle.music}</b>
            <span>SFX</span><b>{st.audioStyle.sfx}</b>
          </div>
        </div>
        <div className="card">
          <h3>🧲 Kỹ thuật giữ chân</h3>
          <ul>{st.retention.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div className="card">
          <h3>💪 Điểm mạnh</h3>
          <ul>{st.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div className="card">
          <h3>🚀 Làm tốt hơn mẫu</h3>
          <ul>{st.improvements.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      </div>

      <div className="card">
        <h3>📋 Công thức làm video cùng phong cách <CopyBtn text={styleGuide(st)} /></h3>
        <pre className="box">{st.recipe}</pre>
      </div>

      <div className="card">
        <h3>🎞 Phân rã cảnh ({st.scenes.length})</h3>
        <table className="table">
          <thead><tr><th>Thời điểm</th><th>Hình ảnh</th><th>Lời</th><th>Cảm xúc</th></tr></thead>
          <tbody>
            {st.scenes.map((x, i) => (
              <tr key={i}><td className="mono">{x.time}</td><td>{x.visual}</td><td>{x.narration}</td><td>{x.emotion}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="card">
        <summary><b>📝 Lời thoại / transcript</b> <CopyBtn text={st.transcript} /></summary>
        <pre className="box">{st.transcript}</pre>
      </details>
    </div>
  );
}

export function StyleSelect({ value, onChange }: { value?: string; onChange: (id: string | undefined) => void }) {
  const { styles } = useStore();
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">— Không dùng —</option>
      {styles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );
}
