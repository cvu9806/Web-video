import { useRef, useState } from 'react';
import { Field } from '../components/ui';
import { kvGet } from '../lib/db';
import { listModels, type ModelInfo } from '../lib/gemini';
import { download } from '../lib/media';
import { useStore } from '../lib/store';
import { VOICES, VOICE_DESC } from '../lib/types';

export function SettingsPage() {
  const { settings: s, setSettings, importData } = useStore();
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [msg, setMsg] = useState('');
  const [show, setShow] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const check = async () => {
    setMsg('Đang kiểm tra key…');
    try {
      const m = await listModels(s.apiKey);
      setModels(m.filter((x) => x.methods.includes('generateContent')));
      setMsg(`✅ Key hợp lệ — tìm thấy ${m.length} model.`);
    } catch (e) {
      setMsg('⚠️ ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  const textModels = models.filter((m) => !/tts|image|embedding|aqa|imagen|veo/i.test(m.id));
  const ttsModels = models.filter((m) => /tts/i.test(m.id));
  const imgModels = models.filter((m) => /image/i.test(m.id));
  const ModelPick = ({ k, list }: { k: 'textModel' | 'ttsModel' | 'imageModel'; list: ModelInfo[] }) => (
    <>
      <input list={k} value={s[k]} onChange={(e) => setSettings({ [k]: e.target.value })} />
      <datalist id={k}>{list.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</datalist>
    </>
  );

  return (
    <div className="narrow">
      <h1>Cài đặt</h1>
      <div className="card">
        <h3>🔑 Google AI Studio</h3>
        <Field label="Gemini API key" hint="Key chỉ lưu trong trình duyệt của bạn và chỉ gửi tới generativelanguage.googleapis.com.">
          <div className="row gap">
            <input type={show ? 'text' : 'password'} value={s.apiKey} onChange={(e) => setSettings({ apiKey: e.target.value.trim() })} placeholder="AIza..." />
            <button className="ghost" onClick={() => setShow(!show)}>{show ? 'Ẩn' : 'Hiện'}</button>
            <button onClick={check} disabled={!s.apiKey}>Kiểm tra</button>
          </div>
        </Field>
        <p className="muted">Chưa có key? Vào <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a> → “Create API key”.</p>
        {msg && <div className="notice info">{msg}</div>}
      </div>

      <div className="card">
        <h3>🤖 Model</h3>
        <p className="muted">Bấm “Kiểm tra” ở trên để có danh sách model khả dụng với key của bạn.</p>
        <div className="grid2">
          <Field label="Model viết (nghiên cứu, kịch bản, storyboard)"><ModelPick k="textModel" list={textModels} /></Field>
          <Field label="Model giọng đọc (TTS)"><ModelPick k="ttsModel" list={ttsModels} /></Field>
          <Field label="Model tạo ảnh nền / thumbnail"><ModelPick k="imageModel" list={imgModels} /></Field>
          <Field label="Giọng đọc">
            <select value={s.voice} onChange={(e) => setSettings({ voice: e.target.value })}>
              {VOICES.map((v) => <option key={v} value={v}>{v} — {VOICE_DESC[v]}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Chỉ dẫn giọng đọc (tuỳ chọn)" hint='VD: "Đọc với giọng vui tươi, nhanh" — để trống nếu muốn đọc bình thường.'>
          <input value={s.voiceStyle} onChange={(e) => setSettings({ voiceStyle: e.target.value })} />
        </Field>
        <Field label="Phong cách ảnh nền AI (tiếng Anh)">
          <input value={s.imageStyle} onChange={(e) => setSettings({ imageStyle: e.target.value })} />
        </Field>
        <label className="check"><input type="checkbox" checked={s.useSearch} onChange={(e) => setSettings({ useSearch: e.target.checked })} /> Dùng Google Search khi nghiên cứu thị trường (dữ liệu mới, có nguồn)</label>
      </div>

      <div className="card">
        <h3>💾 Dữ liệu</h3>
        <p className="muted">Kênh và video lưu trong trình duyệt này (IndexedDB). Sao lưu để chuyển máy. File sao lưu gồm kênh, video và phong cách; không gồm ảnh, giọng đọc, nhạc đã tạo.</p>
        <div className="row gap">
          <button onClick={async () => download(new Blob([JSON.stringify(await kvGet('data'), null, 2)], { type: 'application/json' }), 'video-studio-backup.json')}>⬇️ Sao lưu JSON</button>
          <button className="ghost" onClick={() => file.current?.click()}>⬆️ Khôi phục</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const d = JSON.parse(await f.text());
              if (confirm('Thay toàn bộ dữ liệu hiện tại bằng file sao lưu?')) importData(d);
            } catch { alert('File không hợp lệ'); }
          }} />
        </div>
      </div>
    </div>
  );
}
