// Lên lịch âm thanh (giọng đọc + nhạc nền tự hạ âm) và xuất video bằng MediaRecorder theo thời gian thực.
import fixWebmDuration from 'fix-webm-duration';
import { renderFrame, totalDuration, type Assets, type TimelineItem } from './engine';
import type { Look } from './types';

export function pickMime() {
  const list = [
    // MP4 chỉ khi mã hoá được H.264 + AAC (tương thích mọi nền tảng); nếu không thì WebM
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return list.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';
}

/**
 * Phát giọng đọc các cảnh và nhạc nền từ vị trí `from` (giây).
 * t0 = thời điểm AudioContext tương ứng với giây 0 của video.
 */
export function scheduleAudio(
  ac: BaseAudioContext, dest: AudioNode, tl: TimelineItem[], assets: Assets, music: AudioBuffer | null, volume: number, from: number, t0: number,
): AudioScheduledSourceNode[] {
  const sources: AudioScheduledSourceNode[] = [];
  const now = ac.currentTime;
  for (const it of tl) {
    const buf = it.scene.audioId ? assets.audio.get(it.scene.audioId) : undefined;
    if (!buf || it.start + buf.duration <= from) continue;
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    const offset = Math.max(0, from - it.start);
    src.start(Math.max(now, t0 + it.start + offset), offset);
    sources.push(src);
  }
  const total = totalDuration(tl);
  if (music && volume > 0 && from < total) {
    const src = ac.createBufferSource();
    src.buffer = music;
    src.loop = true;
    const g = ac.createGain();
    const duck = volume * 0.35;
    const at = (t: number) => Math.max(now, t0 + t);
    g.gain.setValueAtTime(volume, now);
    // hạ nhạc khi có giọng đọc
    for (const it of tl) {
      if (!it.scene.audioId || it.start + it.speech < from) continue;
      g.gain.setTargetAtTime(duck, at(it.start - 0.15), 0.08);
      g.gain.setTargetAtTime(volume, at(it.start + it.speech), 0.25);
    }
    g.gain.setTargetAtTime(0, at(total - 1.2), 0.35);
    src.connect(g).connect(dest);
    src.start(now + Math.max(0, t0 + from - now), from % music.duration);
    src.stop(at(total) + 0.05);
    sources.push(src);
  }
  return sources;
}

export async function exportVideo(
  canvas: HTMLCanvasElement,
  tl: TimelineItem[],
  assets: Assets,
  opts: { captions: boolean; look: Look; music: AudioBuffer | null; onProgress: (p: number) => void; signal: { cancelled: boolean } },
): Promise<{ blob: Blob; ext: string }> {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const total = totalDuration(tl);
  const mime = pickMime();
  if (!mime) throw new Error('Trình duyệt không hỗ trợ ghi video. Hãy dùng Chrome hoặc Edge bản mới.');
  const ropts = { captions: opts.captions, look: opts.look };

  const ac = new AudioContext();
  await ac.resume();
  const dest = ac.createMediaStreamDestination();
  // nguồn im lặng giữ rãnh âm thanh luôn có dữ liệu — nếu không, bộ ghi chờ âm thanh và không ghi ra khung nào
  const silence = ac.createConstantSource();
  silence.offset.value = 0;
  silence.connect(dest);
  silence.start();
  const stream = canvas.captureStream(30);
  dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));

  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));

  renderFrame(ctx, W, H, tl, 0, assets, ropts);
  rec.start(500);
  const t0 = ac.currentTime + 0.15;
  scheduleAudio(ac, dest, tl, assets, opts.music, opts.look.musicVolume, 0, t0);

  await new Promise<void>((resolve) => {
    const tick = () => {
      const t = ac.currentTime - t0;
      if (opts.signal.cancelled || t >= total) return resolve();
      renderFrame(ctx, W, H, tl, Math.max(0, t), assets, ropts);
      opts.onProgress(Math.max(0, t) / total);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  renderFrame(ctx, W, H, tl, total, assets, ropts);
  await new Promise((r) => setTimeout(r, 250));
  rec.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  await ac.close();
  const type = mime.split(';')[0];
  let blob = new Blob(chunks, { type });
  if (type === 'video/webm') {
    // MediaRecorder không ghi thời lượng vào WebM → trình phát không tua được; ghi bổ sung
    blob = await fixWebmDuration(blob, total * 1000, { logger: false }).catch(() => blob);
  }
  return { blob, ext: type === 'video/mp4' ? 'mp4' : 'webm' };
}
