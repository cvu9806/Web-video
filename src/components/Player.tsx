import { useEffect, useMemo, useRef, useState } from 'react';
import { buildTimeline, dims, renderFrame, toSRT, totalDuration } from '../lib/engine';
import { exportVideo, pickMime } from '../lib/exporter';
import { audioCtx, download, useSceneAssets } from '../lib/media';
import type { Project } from '../lib/types';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 50) || 'video';

export function Player({ project, onExported }: { project: Project; onExported?: () => void }) {
  const assets = useSceneAssets(project.scenes);
  const tl = useMemo(() => buildTimeline(project.scenes, assets.audio), [project.scenes, assets]);
  const total = totalDuration(tl);
  const { W, H } = dims(project.aspect);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [exporting, setExporting] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; name: string; size: number } | null>(null);
  const [err, setErr] = useState('');
  const play = useRef<{ start: number; sources: AudioBufferSourceNode[]; raf: number } | null>(null);
  const cancel = useRef({ cancelled: false });

  const draw = (t: number) => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) renderFrame(ctx, W, H, tl, t, assets, { captions });
  };

  useEffect(() => {
    if (!playing && exporting === null) draw(time);
  });

  const stop = () => {
    if (!play.current) return;
    cancelAnimationFrame(play.current.raf);
    play.current.sources.forEach((s) => { try { s.stop(); } catch { /* đã dừng */ } });
    play.current = null;
    setPlaying(false);
  };
  useEffect(() => stop, []);
  useEffect(() => { stop(); setTime((t) => Math.min(t, total)); }, [tl]); // eslint-disable-line

  const start = async (from: number) => {
    stop();
    if (from >= total - 0.05) from = 0;
    const ac = audioCtx();
    await ac.resume();
    const t0 = ac.currentTime - from;
    const sources: AudioBufferSourceNode[] = [];
    for (const it of tl) {
      const buf = it.scene.audioId ? assets.audio.get(it.scene.audioId) : undefined;
      if (!buf || it.start + buf.duration <= from) continue;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(ac.destination);
      const offset = Math.max(0, from - it.start);
      src.start(t0 + it.start + offset, offset);
      sources.push(src);
    }
    const state = { start: t0, sources, raf: 0 };
    play.current = state;
    setPlaying(true);
    const tick = () => {
      const t = ac.currentTime - t0;
      if (t >= total) { draw(total); setTime(total); stop(); return; }
      draw(t);
      setTime(t);
      state.raf = requestAnimationFrame(tick);
    };
    state.raf = requestAnimationFrame(tick);
  };

  const doExport = async () => {
    stop();
    setErr('');
    setResult(null);
    cancel.current = { cancelled: false };
    setExporting(0);
    try {
      const { blob, ext } = await exportVideo(canvas.current!, tl, assets, {
        captions, onProgress: (p) => setExporting(p), signal: cancel.current,
      });
      if (!cancel.current.cancelled) {
        setResult({ url: URL.createObjectURL(blob), name: `${slug(project.title)}.${ext}`, size: blob.size });
        onExported?.();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(null);
    }
  };

  const voiced = project.scenes.filter((s) => s.audioId).length;
  return (
    <div className="player">
      <div className={`stage ${project.aspect === '9:16' ? 'portrait' : ''}`}>
        <canvas ref={canvas} width={W} height={H} />
      </div>
      <div className="controls">
        <button disabled={exporting !== null || !tl.length} onClick={() => (playing ? stop() : start(time))}>
          {playing ? '⏸ Dừng' : '▶ Phát'}
        </button>
        <input
          type="range" min={0} max={total || 1} step={0.01} value={time} disabled={exporting !== null}
          onChange={(e) => { const t = Number(e.target.value); setTime(t); if (playing) start(t); else draw(t); }}
        />
        <span className="mono">{fmt(time)} / {fmt(total)}</span>
        <label className="check"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> Phụ đề</label>
      </div>
      <div className="row wrap gap">
        {exporting === null ? (
          <button className="primary" disabled={!tl.length} onClick={doExport}>🎬 Xuất video ({pickMime().startsWith('video/mp4') ? 'MP4' : 'WebM'})</button>
        ) : (
          <>
            <div className="progress"><div style={{ width: `${exporting * 100}%` }} /></div>
            <span>Đang ghi {Math.round(exporting * 100)}%…</span>
            <button className="ghost" onClick={() => (cancel.current.cancelled = true)}>Huỷ</button>
          </>
        )}
        <button className="ghost" disabled={!tl.length} onClick={() => download(new Blob([toSRT(tl)], { type: 'text/plain' }), `${slug(project.title)}.srt`)}>
          📝 Tải phụ đề .srt
        </button>
        {result && (
          <a className="button success" href={result.url} download={result.name}>
            ⬇️ Tải {result.name} ({(result.size / 1048576).toFixed(1)} MB)
          </a>
        )}
      </div>
      {exporting !== null && <p className="muted">Video được ghi theo thời gian thực — giữ tab này mở và hiển thị cho tới khi xong.</p>}
      {voiced < project.scenes.length && (
        <p className="muted">🔈 {project.scenes.length - voiced}/{project.scenes.length} cảnh chưa có giọng đọc — thời lượng các cảnh này đang được ước tính. Tạo giọng ở bước Storyboard.</p>
      )}
      {err && <div className="notice error">⚠️ {err}</div>}
    </div>
  );
}
