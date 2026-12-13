import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { buildTimeline, dims, drawScene, type Assets } from '../lib/engine';
import { DEFAULT_LOOK, type Aspect, type Look, type Scene } from '../lib/types';

export function Markdown({ text }: { text: string }) {
  const html = DOMPurify.sanitize(marked.parse(text, { async: false }) as string);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Chạy tác vụ bất đồng bộ, giữ trạng thái đang chạy và lỗi. */
export function useTask() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);
  return { busy, error, run, setError };
}

export function TaskStatus({ busy, error }: { busy: string | null; error: string | null }) {
  if (busy) return <div className="notice info"><span className="spinner" /> {busy}</div>;
  if (error) return <div className="notice error">⚠️ {error}</div>;
  return null;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-bg" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="ghost" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="ghost small"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setOk(true);
        setTimeout(() => setOk(false), 1200);
      }}
    >
      {ok ? '✓ Đã chép' : '📋 Chép'}
    </button>
  );
}

/** Ảnh xem trước tĩnh của một cảnh. */
export function SceneThumb({ scene, index, aspect, assets, look }: { scene: Scene; index: number; aspect: Aspect; assets: Assets; look?: Look }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { W, H } = dims(aspect);
  const cw = aspect === '9:16' ? 180 : 320;
  const ch = (cw * H) / W;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    c.width = cw * dpr;
    c.height = ch * dpr;
    ctx.setTransform((cw * dpr) / W, 0, 0, (ch * dpr) / H, 0, 0);
    const it = buildTimeline([scene], assets.audio)[0];
    drawScene(ctx, W, H, scene, Math.min(1.6, it.speech * 0.5), it.speech, assets, index, { ...DEFAULT_LOOK, ...look });
  }, [scene, assets, index, W, H, cw, ch, look]);
  return <canvas ref={ref} style={{ width: cw, height: ch }} className="thumb" />;
}
