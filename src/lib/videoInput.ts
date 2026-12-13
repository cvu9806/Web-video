// Chuẩn bị video mẫu để Gemini phân tích: link YouTube, file nhỏ gửi thẳng, file lớn tải lên Files API,
// hoặc dự phòng bằng cách cắt khung hình ngay trong trình duyệt.
import { uploadFile, type InputPart } from './gemini';

export type VideoSource = { kind: 'youtube'; url: string } | { kind: 'file'; file: File };

const INLINE_LIMIT = 14 * 1024 * 1024;

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export function normalizeYoutube(url: string) {
  const id = youtubeId(url);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

function blobToBase64(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

function loadVideo(file: File): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.muted = true;
    v.preload = 'auto';
    v.src = URL.createObjectURL(file);
    v.onloadedmetadata = () => resolve(v);
    v.onerror = () => reject(new Error('Trình duyệt không đọc được file video này (thử MP4/WebM).'));
  });
}

function seek(v: HTMLVideoElement, t: number) {
  return new Promise<void>((resolve) => {
    const done = () => { v.removeEventListener('seeked', done); resolve(); };
    v.addEventListener('seeked', done);
    v.currentTime = t;
  });
}

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export async function videoInfo(file: File) {
  const v = await loadVideo(file);
  const info = { duration: v.duration, width: v.videoWidth, height: v.videoHeight };
  URL.revokeObjectURL(v.src);
  return info;
}

/** Cắt `count` khung hình đều nhau, trả về JPEG. */
export async function captureFrames(file: File, count: number, width = 640): Promise<{ t: number; blob: Blob }[]> {
  const v = await loadVideo(file);
  const d = v.duration || 1;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round((width * (v.videoHeight || 9)) / (v.videoWidth || 16));
  const ctx = c.getContext('2d')!;
  const out: { t: number; blob: Blob }[] = [];
  for (let i = 0; i < count; i++) {
    const t = Math.min(d - 0.05, (d * (i + 0.5)) / count);
    await seek(v, t);
    ctx.drawImage(v, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.72));
    out.push({ t, blob });
  }
  URL.revokeObjectURL(v.src);
  return out;
}

export async function buildVideoParts(
  apiKey: string, src: VideoSource, onStatus: (s: string) => void,
): Promise<{ parts: InputPart[]; mode: 'video' | 'frames'; note: string }> {
  if (src.kind === 'youtube') {
    const url = normalizeYoutube(src.url);
    if (!url) throw new Error('Link YouTube không hợp lệ.');
    return { parts: [{ fileData: { fileUri: url } }], mode: 'video', note: '' };
  }
  const f = src.file;
  const mime = f.type || 'video/mp4';
  if (f.size <= INLINE_LIMIT) {
    onStatus('Đang đọc file video…');
    return { parts: [{ inlineData: { mimeType: mime, data: await blobToBase64(f) } }], mode: 'video', note: '' };
  }
  try {
    const up = await uploadFile(apiKey, f, f.name, onStatus);
    return { parts: [{ fileData: { fileUri: up.uri, mimeType: up.mimeType } }], mode: 'video', note: '' };
  } catch (e) {
    onStatus('Không tải được file lên Gemini — chuyển sang phân tích bằng khung hình…');
    const { duration } = await videoInfo(f);
    const count = Math.min(48, Math.max(12, Math.round(duration / 3)));
    const frames = await captureFrames(f, count);
    const parts: InputPart[] = [];
    for (const fr of frames) {
      parts.push({ text: `Khung hình tại ${mmss(fr.t)}:` });
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: await blobToBase64(fr.blob) } });
    }
    return {
      parts,
      mode: 'frames',
      note: `Chỉ có ${count} khung hình (không có âm thanh) của video dài ${mmss(duration)}. Hãy suy luận lời thoại/âm thanh từ chữ trên hình nếu có; ghi rõ phần nào là suy đoán. (${e instanceof Error ? e.message : ''})`,
    };
  }
}
