// Xuất video: ghi lại canvas (30fps) + giọng đọc bằng MediaRecorder, chạy theo thời gian thực.
import { renderFrame, totalDuration, type Assets, type TimelineItem } from './engine';

export function pickMime() {
  const list = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return list.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';
}

export async function exportVideo(
  canvas: HTMLCanvasElement,
  tl: TimelineItem[],
  assets: Assets,
  opts: { captions: boolean; onProgress: (p: number) => void; signal: { cancelled: boolean } },
): Promise<{ blob: Blob; ext: string }> {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const total = totalDuration(tl);
  const mime = pickMime();
  if (!mime) throw new Error('Trình duyệt không hỗ trợ ghi video. Hãy dùng Chrome hoặc Edge bản mới.');

  const ac = new AudioContext();
  await ac.resume();
  const dest = ac.createMediaStreamDestination();
  const stream = canvas.captureStream(30);
  dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));

  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));

  renderFrame(ctx, W, H, tl, 0, assets, opts);
  rec.start(500);
  const t0 = ac.currentTime + 0.15;
  for (const it of tl) {
    const buf = it.scene.audioId ? assets.audio.get(it.scene.audioId) : undefined;
    if (!buf) continue;
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    src.start(t0 + it.start);
  }

  await new Promise<void>((resolve) => {
    const tick = () => {
      const t = ac.currentTime - t0;
      if (opts.signal.cancelled || t >= total) return resolve();
      renderFrame(ctx, W, H, tl, Math.max(0, t), assets, opts);
      opts.onProgress(Math.max(0, t) / total);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  renderFrame(ctx, W, H, tl, total, assets, opts);
  await new Promise((r) => setTimeout(r, 250));
  rec.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  await ac.close();
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' };
}
