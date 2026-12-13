import { useState } from 'react';
import { Player } from '../components/Player';
import { CopyBtn, Field, Markdown, SceneThumb, TaskStatus, useTask } from '../components/ui';
import {
  lookFromStyle, makeSceneImage, makeSceneVoice, makeThumbnail, refineScript, reviewScript, runMeta, runResearch, runScript, runStoryboard,
} from '../lib/ai';
import { mediaPut } from '../lib/db';
import { useMediaUrl, useSceneAssets } from '../lib/media';
import { useStore } from '../lib/store';
import {
  ACTIONS, CAMERAS, EXPRESSIONS, OVERLAY_STYLES, POSITIONS, PROP_ANIMS, PROP_POSITIONS, SETTINGS, SETTING_LABEL,
  CAPTION_LABEL, CAPTION_STYLES, DEFAULT_LOOK, STATUS_LABEL, TRANSITIONS, VOICES, VOICE_DESC, uid,
  type Aspect, type CaptionStyle, type Channel, type Look, type Project, type Scene, type SceneCharacter, type Status, type StyleProfile,
} from '../lib/types';
import { go } from './Channels';
import { StyleSelect } from './StylesPage';

const ORDER: Status[] = ['idea', 'research', 'script', 'storyboard', 'video', 'published'];
const atLeast = (cur: Status, s: Status): Status => (ORDER.indexOf(cur) >= ORDER.indexOf(s) ? cur : s);

const TABS = [
  ['research', '1. Nghiên cứu thị trường'],
  ['script', '2. Kịch bản'],
  ['storyboard', '3. Storyboard'],
  ['video', '4. Video 2D'],
  ['publish', '5. Đăng tải'],
] as const;
type Tab = (typeof TABS)[number][0];

interface TabProps {
  p: Project;
  ch: Channel;
  style?: StyleProfile;
  update: (patch: Partial<Project> | ((p: Project) => Partial<Project>)) => void;
  setTab: (t: Tab) => void;
}

export function ProjectPage({ id }: { id: string }) {
  const { projects, channels, styles, updateProject, deleteProject, settings } = useStore();
  const p = projects.find((x) => x.id === id);
  const ch = p && channels.find((c) => c.id === p.channelId);
  const style = p?.styleId ? styles.find((x) => x.id === p.styleId) : undefined;
  const [tab, setTab] = useState<Tab>(() => (p && p.scenes.length ? 'video' : 'research'));
  const auto = useTask();
  const [log, setLog] = useState<string[]>([]);
  if (!p || !ch) return <div className="empty">Không tìm thấy video.</div>;
  const update: TabProps['update'] = (patch) => updateProject(p.id, patch);

  const runAll = () =>
    auto.run('Đang chạy tự động…', async () => {
      const L = (s: string) => setLog((l) => [...l, s]);
      setLog([]);
      let cur = { ...p };
      if (!cur.research) {
        L('🔎 Nghiên cứu thị trường…');
        const research = await runResearch(settings, ch, cur, '', style);
        cur = { ...cur, research, status: atLeast(cur.status, 'research') };
        update({ research, status: cur.status });
      }
      if (!cur.topic && cur.research?.ideas[0]) {
        const i = cur.research.ideas[0];
        L(`💡 Chọn đề tài: ${i.title}`);
        cur = { ...cur, topic: i.title, angle: i.angle, title: i.title };
        update({ topic: i.title, angle: i.angle, title: i.title });
      }
      L('✍️ Viết kịch bản…');
      const script = await runScript(settings, ch, cur, style);
      cur = { ...cur, script, status: atLeast(cur.status, 'script') };
      update({ script, status: cur.status });
      L('🎞 Dựng storyboard…');
      const scenes = await runStoryboard(settings, ch, cur, style);
      update({ scenes, status: atLeast(cur.status, 'storyboard') });
      L('🔈 Tạo giọng đọc…');
      for (let i = 0; i < scenes.length; i++) {
        L(`   giọng cảnh ${i + 1}/${scenes.length}`);
        const audioId = await makeSceneVoice(settings, scenes[i], cur.look);
        const sid = scenes[i].id;
        update((pp) => ({ scenes: pp.scenes.map((s) => (s.id === sid ? { ...s, audioId } : s)) }));
      }
      L('✅ Xong! Xem và xuất video ở bước 4.');
      setTab('video');
    });

  return (
    <div>
      <div className="page-head">
        <div className="grow">
          <a className="muted" href={`#/channel/${ch.id}`}>← {ch.name}</a>
          <input className="title-input" value={p.title} onChange={(e) => update({ title: e.target.value })} />
        </div>
        <div className="row gap">
          <button className="ghost danger" onClick={() => { if (confirm('Xoá video này?')) { deleteProject(p.id); go('/channel/' + ch.id); } }}>🗑</button>
          <button className="primary" disabled={!!auto.busy} onClick={runAll} title="Nghiên cứu → đề tài → kịch bản → storyboard → giọng đọc">⚡ Tự động toàn bộ</button>
        </div>
      </div>
      <div className="row wrap gap meta-bar">
        <Field label="Trạng thái">
          <select value={p.status} onChange={(e) => update({ status: e.target.value as Status })}>
            {ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </Field>
        <Field label="Khung hình">
          <select value={p.aspect} onChange={(e) => update({ aspect: e.target.value as Aspect })}>
            <option value="16:9">16:9 ngang (YouTube)</option>
            <option value="9:16">9:16 dọc (Shorts/TikTok/Reels)</option>
          </select>
        </Field>
        <Field label="Độ dài mục tiêu (giây)">
          <input type="number" min={15} max={900} value={p.targetSeconds} onChange={(e) => update({ targetSeconds: Number(e.target.value) || 60 })} />
        </Field>
        <Field label="Phong cách mẫu">
          <StyleSelect value={p.styleId} onChange={(styleId) => {
            const st = styles.find((x) => x.id === styleId);
            update({ styleId, ...(st ? { look: lookFromStyle(st, p.look) } : {}) });
          }} />
        </Field>
        <Field label="Ngày đăng">
          <input type="date" value={p.publishDate} onChange={(e) => update({ publishDate: e.target.value })} />
        </Field>
      </div>
      {(auto.busy || auto.error || log.length > 0) && (
        <div className="card">
          <TaskStatus {...auto} />
          {log.length > 0 && <pre className="log">{log.join('\n')}</pre>}
        </div>
      )}
      <div className="tabs">
        {TABS.map(([k, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {style && (
        <div className="notice info style-note">
          🎨 Đang theo phong cách <a href={`#/style/${style.id}`}>{style.name}</a> — {style.avgSceneSec.toFixed(1)}s/cảnh, hook: {style.hook.technique}
        </div>
      )}
      {tab === 'research' && <ResearchTab p={p} ch={ch} style={style} update={update} setTab={setTab} />}
      {tab === 'script' && <ScriptTab p={p} ch={ch} style={style} update={update} setTab={setTab} />}
      {tab === 'storyboard' && <StoryboardTab p={p} ch={ch} style={style} update={update} setTab={setTab} />}
      {tab === 'video' && (
        <>
          <LookEditor p={p} update={update} />
          <div className="card">
            <Player project={p} onExported={() => update((pp) => ({ status: atLeast(pp.status, 'video') }))} />
          </div>
        </>
      )}
      {tab === 'publish' && <PublishTab p={p} ch={ch} style={style} update={update} setTab={setTab} />}
    </div>
  );
}

function ResearchTab({ p, ch, style, update, setTab }: TabProps) {
  const { settings } = useStore();
  const t = useTask();
  const [focus, setFocus] = useState(p.research?.focus || '');
  return (
    <div className="card">
      <p className="muted">Bắt đầu bằng phân tích thị trường: xu hướng ngách, đối thủ, insight khán giả và khoảng trống cơ hội — rồi chọn đề tài từ kết quả.</p>
      <Field label="Trọng tâm cần phân tích (tuỳ chọn)">
        <input value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="VD: so sánh 3 kênh đối thủ lớn nhất; đề tài cho mùa Tết" />
      </Field>
      <div className="row gap">
        <button className="primary" disabled={!!t.busy} onClick={() => t.run('Gemini đang nghiên cứu thị trường (có thể mất 30–60 giây)…', async () => {
          const research = await runResearch(settings, ch, p, focus, style);
          update((pp) => ({ research, status: atLeast(pp.status, 'research') }));
        })}>🔎 {p.research ? 'Nghiên cứu lại' : 'Phân tích thị trường'}</button>
      </div>
      <TaskStatus {...t} />

      <h3>Hoặc tự nhập đề tài</h3>
      <div className="grid2">
        <Field label="Đề tài"><input value={p.topic} onChange={(e) => update({ topic: e.target.value })} /></Field>
        <Field label="Góc tiếp cận"><input value={p.angle} onChange={(e) => update({ angle: e.target.value })} /></Field>
      </div>
      {p.topic && <button onClick={() => setTab('script')}>Tiếp: viết kịch bản →</button>}

      {p.research && (
        <>
          <h3>💡 Đề tài đề xuất</h3>
          <div className="ideas">
            {p.research.ideas.map((i, k) => (
              <div key={k} className={`idea ${p.topic === i.title ? 'picked' : ''}`}>
                <b>{i.title}</b>
                <p><i>Góc:</i> {i.angle}</p>
                <p><i>Hook:</i> “{i.hook}”</p>
                <p className="muted">{i.why}</p>
                <button className="small" onClick={() => { update({ topic: i.title, angle: i.angle, title: i.title }); setTab('script'); }}>Chọn đề tài này</button>
              </div>
            ))}
          </div>
          <h3>📊 Báo cáo nghiên cứu <small className="muted">({new Date(p.research.at).toLocaleString('vi-VN')})</small></h3>
          <Markdown text={p.research.text} />
          {p.research.sources.length > 0 && (
            <>
              <h4>Nguồn tham khảo</h4>
              <ol className="sources">
                {p.research.sources.map((s) => <li key={s.uri}><a href={s.uri} target="_blank" rel="noreferrer">{s.title}</a></li>)}
              </ol>
            </>
          )}
        </>
      )}
    </div>
  );
}

function ScriptTab({ p, ch, style, update, setTab }: TabProps) {
  const { settings } = useStore();
  const t = useTask();
  const [ins, setIns] = useState('');
  const [improved, setImproved] = useState('');
  return (
    <div className="card">
      {!p.research && <div className="notice warn">Chưa có nghiên cứu thị trường — nên làm bước 1 trước để kịch bản bám đúng xu hướng và khán giả.</div>}
      <div className="grid2">
        <Field label="Đề tài"><input value={p.topic} onChange={(e) => update({ topic: e.target.value })} /></Field>
        <Field label="Góc tiếp cận"><input value={p.angle} onChange={(e) => update({ angle: e.target.value })} /></Field>
      </div>
      <Field label="Yêu cầu thêm cho kịch bản (tuỳ chọn)">
        <textarea rows={2} value={p.scriptNotes} onChange={(e) => update({ scriptNotes: e.target.value })} placeholder="VD: có 2 nhân vật Minh và Lan đối thoại, giọng hài hước, kết bằng câu hỏi" />
      </Field>
      <button className="primary" disabled={!!t.busy || !(p.topic || p.title)} onClick={() => t.run('Gemini đang viết kịch bản…', async () => {
        const script = await runScript(settings, ch, p, style);
        update((pp) => ({ script, status: atLeast(pp.status, 'script') }));
      })}>✍️ {p.script ? 'Viết lại kịch bản' : 'Viết kịch bản'}</button>
      <TaskStatus {...t} />
      <Field label={`Kịch bản (${p.script.split(/\s+/).filter(Boolean).length} từ) — có thể sửa trực tiếp`}>
        <textarea className="script" rows={18} value={p.script} onChange={(e) => update({ script: e.target.value })} />
      </Field>
      {p.script && (
        <>
          <div className="row gap">
            <input className="grow" value={ins} onChange={(e) => setIns(e.target.value)} placeholder="Yêu cầu chỉnh: VD 'hook gây sốc hơn', 'rút còn 30 giây', 'thêm thoại cho Lan'" />
            <button disabled={!!t.busy || !ins.trim()} onClick={() => t.run('Đang chỉnh kịch bản…', async () => {
              update({ script: await refineScript(settings, ch, p, ins, style) });
              setIns('');
            })}>🔁 Chỉnh</button>
          </div>
          <div className="review">
            <div className="row wrap gap">
              <button disabled={!!t.busy} onClick={() => t.run('Đang chấm điểm kịch bản…', async () => {
                const r = await reviewScript(settings, ch, p, style);
                setImproved(r.improved);
                update({ review: r.review });
              })}>🧪 Chấm điểm & đề xuất cải tiến</button>
              <button disabled={!!t.busy} title="Chấm điểm → áp dụng bản cải tiến → chấm lại, tối đa 3 vòng hoặc khi đạt 8.5/10" onClick={() => t.run('Đang tự cải tiến kịch bản…', async () => {
                let cur = p;
                for (let round = 1; round <= 3; round++) {
                  const r = await reviewScript(settings, ch, cur, style);
                  update({ review: r.review });
                  if (r.review.score >= 8.5 || !r.improved.trim()) break;
                  cur = { ...cur, script: r.improved };
                  update({ script: r.improved });
                }
                setImproved('');
              })}>♻️ Tự cải tiến tới khi đạt ≥ 8.5</button>
            </div>
            {p.review && (
              <div className="review-box">
                <div className="score" data-good={p.review.score >= 8}>{p.review.score.toFixed(1)}<small>/10</small></div>
                <div className="grow">
                  <b>{p.review.verdict}</b>
                  <div className="criteria">
                    {p.review.criteria.map((c) => (
                      <div key={c.name} title={c.note}>
                        <span>{c.name}</span>
                        <div className="bar"><div style={{ width: `${c.score * 10}%` }} /></div>
                        <span className="mono">{c.score}</span>
                      </div>
                    ))}
                  </div>
                  {p.review.issues.length > 0 && <ul>{p.review.issues.map((x, i) => <li key={i}>{x}</li>)}</ul>}
                  {improved && (
                    <div className="row gap">
                      <button className="primary small" onClick={() => { update({ script: improved }); setImproved(''); }}>✅ Áp dụng bản cải tiến</button>
                      <button className="ghost small" onClick={() => setImproved('')}>Bỏ qua</button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <p><button onClick={() => setTab('storyboard')}>Tiếp: tạo storyboard →</button></p>
        </>
      )}
    </div>
  );
}

function StoryboardTab({ p, ch, style, update, setTab }: TabProps) {
  const { settings } = useStore();
  const t = useTask();
  const assets = useSceneAssets(p.scenes);
  const setScene = (sid: string, patch: Partial<Scene>) =>
    update((pp) => ({ scenes: pp.scenes.map((s) => (s.id === sid ? { ...s, ...patch } : s)) }));
  const move = (i: number, d: number) =>
    update((pp) => {
      const a = [...pp.scenes];
      const j = i + d;
      if (j < 0 || j >= a.length) return {};
      [a[i], a[j]] = [a[j], a[i]];
      return { scenes: a };
    });

  const bulk = (kind: 'voice' | 'image') =>
    t.run(kind === 'voice' ? 'Đang tạo giọng đọc…' : 'Đang tạo ảnh nền…', async () => {
      for (const s of p.scenes) {
        if (kind === 'voice' && s.audioId) continue;
        if (kind === 'image' && s.imageId) continue;
        if (kind === 'voice') setScene(s.id, { audioId: await makeSceneVoice(settings, s, p.look) });
        else setScene(s.id, { imageId: await makeSceneImage(settings, s, p.aspect) });
      }
    });

  return (
    <div>
      <div className="card">
        <div className="row wrap gap">
          <button className="primary" disabled={!!t.busy || !p.script.trim()} onClick={() => {
            if (p.scenes.length && !confirm('Tạo lại storyboard sẽ thay toàn bộ cảnh hiện tại. Tiếp tục?')) return;
            t.run('Gemini đang chia cảnh và dàn dựng…', async () => {
              const scenes = await runStoryboard(settings, ch, p, style);
              update((pp) => ({ scenes, status: atLeast(pp.status, 'storyboard') }));
            });
          }}>🎞 {p.scenes.length ? 'Tạo lại storyboard từ kịch bản' : 'Tạo storyboard từ kịch bản'}</button>
          <button disabled={!!t.busy || !p.scenes.length} onClick={() => bulk('voice')}>🔈 Tạo giọng đọc cho mọi cảnh</button>
          <button disabled={!!t.busy || !p.scenes.length} onClick={() => bulk('image')}>🖼 Tạo ảnh nền AI cho mọi cảnh</button>
          <button className="ghost" onClick={() => update((pp) => ({ scenes: [...pp.scenes, blankScene()] }))}>＋ Thêm cảnh</button>
          {p.scenes.length > 0 && <button onClick={() => setTab('video')}>Xem video →</button>}
        </div>
        {!p.script.trim() && <p className="muted">Cần có kịch bản ở bước 2 trước.</p>}
        <p className="muted">Ảnh nền AI là tuỳ chọn — không có ảnh, bộ dựng tự vẽ bối cảnh vector. Giọng đọc quyết định thời lượng từng cảnh.</p>
        <TaskStatus {...t} />
      </div>
      {p.scenes.map((s, i) => (
        <SceneEditor
          key={s.id} s={s} i={i} p={p} assets={assets} busy={!!t.busy}
          set={(patch) => setScene(s.id, patch)}
          onMove={(d) => move(i, d)}
          onDelete={() => update((pp) => ({ scenes: pp.scenes.filter((x) => x.id !== s.id) }))}
          onVoice={() => t.run(`Tạo giọng cảnh ${i + 1}…`, async () => setScene(s.id, { audioId: await makeSceneVoice(settings, s, p.look) }))}
          onImage={() => t.run(`Tạo ảnh nền cảnh ${i + 1}…`, async () => setScene(s.id, { imageId: await makeSceneImage(settings, s, p.aspect) }))}
        />
      ))}
    </div>
  );
}

function blankScene(): Scene {
  return {
    id: uid(), narration: 'Lời đọc mới…', speaker: 'narrator', caption: '', setting: 'abstract',
    colors: ['#8ec5ff', '#e0c3fc', '#ffb86b'], characters: [], props: [], overlayText: '', overlayStyle: 'none',
    transition: 'fade', camera: 'static', imagePrompt: '',
  };
}

function Sel<T extends string>({ value, list, onChange, labels }: { value: T; list: readonly T[]; onChange: (v: T) => void; labels?: Record<string, string> }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)}>
      {list.map((v) => <option key={v} value={v}>{labels?.[v] || v}</option>)}
    </select>
  );
}

function SceneEditor({ s, i, p, assets, busy, set, onMove, onDelete, onVoice, onImage }: {
  s: Scene; i: number; p: Project; assets: ReturnType<typeof useSceneAssets>; busy: boolean;
  set: (patch: Partial<Scene>) => void; onMove: (d: number) => void; onDelete: () => void; onVoice: () => void; onImage: () => void;
}) {
  const audioUrl = useMediaUrl(s.audioId);
  const setChar = (k: number, patch: Partial<SceneCharacter>) => set({ characters: s.characters.map((c, j) => (j === k ? { ...c, ...patch } : c)) });
  return (
    <div className="card scene">
      <div className="scene-left">
        <SceneThumb scene={s} index={i} aspect={p.aspect} assets={assets} look={p.look} />
        <div className="row gap wrap">
          <button className="small" disabled={busy} onClick={onVoice}>🔈 {s.audioId ? 'Tạo lại giọng' : 'Tạo giọng'}</button>
          <button className="small" disabled={busy} onClick={onImage}>🖼 {s.imageId ? 'Ảnh khác' : 'Ảnh nền AI'}</button>
          {s.imageId && <button className="small ghost" onClick={() => set({ imageId: undefined })}>Bỏ ảnh</button>}
        </div>
        {audioUrl && <audio controls src={audioUrl} />}
      </div>
      <div className="scene-right">
        <div className="row between">
          <b>Cảnh {i + 1}</b>
          <div className="row gap">
            <button className="ghost small" onClick={() => onMove(-1)}>↑</button>
            <button className="ghost small" onClick={() => onMove(1)}>↓</button>
            <button className="ghost small danger" onClick={onDelete}>✕</button>
          </div>
        </div>
        <Field label="Lời đọc">
          <textarea rows={2} value={s.narration} onChange={(e) => set({ narration: e.target.value, audioId: undefined })} />
        </Field>
        <div className="grid4">
          <Field label="Người nói"><input value={s.speaker} onChange={(e) => set({ speaker: e.target.value })} /></Field>
          <Field label="Bối cảnh"><Sel value={s.setting} list={SETTINGS} labels={SETTING_LABEL} onChange={(v) => set({ setting: v })} /></Field>
          <Field label="Chuyển cảnh"><Sel value={s.transition} list={TRANSITIONS} onChange={(v) => set({ transition: v })} /></Field>
          <Field label="Máy quay"><Sel value={s.camera} list={CAMERAS} onChange={(v) => set({ camera: v })} /></Field>
          <Field label="Chữ trên hình"><input value={s.overlayText} onChange={(e) => set({ overlayText: e.target.value })} /></Field>
          <Field label="Kiểu chữ"><Sel value={s.overlayStyle} list={OVERLAY_STYLES} onChange={(v) => set({ overlayStyle: v })} /></Field>
          <Field label="Màu (trời · nền · nhấn)">
            <div className="row gap">
              {s.colors.map((c, k) => (
                <input key={k} type="color" value={c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c}
                  onChange={(e) => set({ colors: s.colors.map((x, j) => (j === k ? e.target.value : x)) })} />
              ))}
            </div>
          </Field>
          <Field label="Đạo cụ (emoji, cách nhau bởi dấu cách)">
            <input value={s.props.map((x) => x.emoji).join(' ')} onChange={(e) => {
              const em = e.target.value.split(/\s+/).filter(Boolean).slice(0, 4);
              set({ props: em.map((emoji, k) => ({ ...(s.props[k] || { position: PROP_POSITIONS[k % 4], animation: PROP_ANIMS[0] }), emoji })) });
            }} />
          </Field>
        </div>
        <div className="chars">
          {s.characters.map((c, k) => (
            <div key={k} className="char-row">
              <input type="color" value={c.color} onChange={(e) => setChar(k, { color: e.target.value })} />
              <input value={c.name} onChange={(e) => setChar(k, { name: e.target.value })} style={{ width: 110 }} />
              <Sel value={c.expression} list={EXPRESSIONS} onChange={(v) => setChar(k, { expression: v })} />
              <Sel value={c.action} list={ACTIONS} onChange={(v) => setChar(k, { action: v })} />
              <Sel value={c.position} list={POSITIONS} onChange={(v) => setChar(k, { position: v })} />
              <button className="ghost small" onClick={() => set({ characters: s.characters.filter((_, j) => j !== k) })}>✕</button>
            </div>
          ))}
          {s.characters.length < 3 && (
            <button className="ghost small" onClick={() => set({ characters: [...s.characters, { name: 'Nhân vật', color: '#4f7cff', expression: 'neutral', action: 'idle', position: POSITIONS[s.characters.length] }] })}>
              ＋ Nhân vật
            </button>
          )}
        </div>
        <Field label="Prompt ảnh nền AI (tiếng Anh)"><input value={s.imagePrompt} onChange={(e) => set({ imagePrompt: e.target.value })} /></Field>
      </div>
    </div>
  );
}

function PublishTab({ p, ch, style, update }: TabProps) {
  const { settings } = useStore();
  const t = useTask();
  const thumb = useMediaUrl(p.meta?.thumbnailImageId);
  const m = p.meta;
  return (
    <div className="card">
      <div className="row gap wrap">
        <button className="primary" disabled={!!t.busy || !p.script} onClick={() => t.run('Đang tạo tiêu đề, mô tả, thẻ…', async () => {
          const meta = await runMeta(settings, ch, p, style);
          update({ meta: { ...meta, thumbnailImageId: p.meta?.thumbnailImageId } });
        })}>🚀 {m ? 'Tạo lại gói đăng tải' : 'Tạo gói đăng tải'}</button>
        {m && <button disabled={!!t.busy} onClick={() => t.run('Đang vẽ thumbnail…', async () => {
          const id = await makeThumbnail(settings, m, p.aspect);
          update((pp) => ({ meta: pp.meta && { ...pp.meta, thumbnailImageId: id } }));
        })}>🖼 Vẽ thumbnail AI</button>}
        <button className="ghost" onClick={() => update({ status: 'published' })} disabled={p.status === 'published'}>✅ Đánh dấu đã đăng</button>
      </div>
      {!p.script && <p className="muted">Cần có kịch bản trước.</p>}
      <TaskStatus {...t} />
      {m && (
        <div className="publish">
          <h3>Tiêu đề gợi ý</h3>
          <ul className="titles">
            {m.titles.map((x, k) => (
              <li key={k}>
                <span>{x}</span>
                <span className="row gap"><CopyBtn text={x} /><button className="ghost small" onClick={() => update({ title: x })}>Dùng</button></span>
              </li>
            ))}
          </ul>
          <h3>Mô tả <CopyBtn text={m.description} /></h3>
          <pre className="box">{m.description}</pre>
          <h3>Thẻ <CopyBtn text={m.tags.join(', ')} /></h3>
          <div className="tags">{m.tags.map((x) => <span key={x}>{x}</span>)}</div>
          <h3>Thumbnail</h3>
          <p>Chữ: <b>{m.thumbnailText}</b></p>
          <p className="muted">Prompt: {m.thumbnailPrompt} <CopyBtn text={m.thumbnailPrompt} /></p>
          {thumb && <img className="thumb-img" src={thumb} alt="thumbnail" />}
          <h3>Bình luận ghim <CopyBtn text={m.pinnedComment} /></h3>
          <pre className="box">{m.pinnedComment}</pre>
        </div>
      )}
    </div>
  );
}

function LookEditor({ p, update }: { p: Project; update: TabProps['update'] }) {
  const look: Look = { ...DEFAULT_LOOK, ...p.look };
  const set = (patch: Partial<Look>) => update((pp) => ({ look: { ...DEFAULT_LOOK, ...pp.look, ...patch } }));
  const voiceChanged = !!p.scenes.some((s) => s.audioId);
  return (
    <div className="card">
      <h3>🎨 Giao diện video</h3>
      <div className="grid4">
        <Field label="Kiểu phụ đề">
          <Sel value={look.captionStyle} list={CAPTION_STYLES} labels={CAPTION_LABEL} onChange={(v: CaptionStyle) => set({ captionStyle: v })} />
        </Field>
        <Field label="Màu chữ · màu nhấn · tiêu đề">
          <div className="row gap">
            <input type="color" value={look.captionColor} onChange={(e) => set({ captionColor: e.target.value })} />
            <input type="color" value={look.highlightColor} onChange={(e) => set({ highlightColor: e.target.value })} />
            <input type="color" value={look.titleColor} onChange={(e) => set({ titleColor: e.target.value })} />
          </div>
        </Field>
        <Field label={`Cỡ phụ đề (${Math.round(look.captionScale * 100)}%)`}>
          <input type="range" min={0.7} max={1.6} step={0.05} value={look.captionScale} onChange={(e) => set({ captionScale: Number(e.target.value) })} />
        </Field>
        <Field label="Giọng đọc của video" hint={voiceChanged ? 'Đổi giọng: tạo lại giọng ở bước Storyboard.' : undefined}>
          <select value={look.voice || ''} onChange={(e) => set({ voice: e.target.value || undefined })}>
            <option value="">Theo Cài đặt</option>
            {VOICES.map((v) => <option key={v} value={v}>{v} — {VOICE_DESC[v]}</option>)}
          </select>
        </Field>
      </div>
      <div className="row wrap gap">
        <label className="button">
          🎵 {look.musicName ? 'Đổi nhạc nền' : 'Thêm nhạc nền'}
          <input type="file" accept="audio/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const id = 'music_' + uid();
            await mediaPut(id, f);
            set({ musicId: id, musicName: f.name });
          }} />
        </label>
        {look.musicName && (
          <>
            <span className="muted">{look.musicName}</span>
            <span>Âm lượng</span>
            <input style={{ width: 160 }} type="range" min={0} max={1} step={0.05} value={look.musicVolume} onChange={(e) => set({ musicVolume: Number(e.target.value) })} />
            <span className="mono">{Math.round(look.musicVolume * 100)}%</span>
            <button className="ghost small" onClick={() => set({ musicId: undefined, musicName: undefined })}>Bỏ nhạc</button>
          </>
        )}
      </div>
      <p className="muted">Nhạc nền tự lặp, tự hạ âm khi có giọng đọc và nhỏ dần ở cuối. Hãy dùng nhạc bạn có quyền sử dụng (VD: YouTube Audio Library).</p>
    </div>
  );
}
