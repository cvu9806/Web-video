// Gọi Gemini API (Google AI Studio) trực tiếp từ trình duyệt bằng API key của người dùng.
import type { Source } from './types';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

interface Part {
  text?: string;
  thought?: boolean;
  inlineData?: { mimeType: string; data: string };
}

async function post(apiKey: string, model: string, body: unknown, retries = 2): Promise<any> {
  if (!apiKey) throw new GeminiError('Chưa nhập API key. Vào Cài đặt để dán key từ Google AI Studio.');
  const m = model.replace(/^models\//, '');
  const res = await fetch(`${BASE}/models/${encodeURIComponent(m)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
  });
  if (res.status === 429 || res.status === 503) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, res.status === 429 ? 15000 : 4000));
      return post(apiKey, model, body, retries - 1);
    }
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new GeminiError(json?.error?.message || `Lỗi ${res.status} từ Gemini API`, res.status);
  }
  return json;
}

function parts(json: any): Part[] {
  const cand = json?.candidates?.[0];
  if (!cand) {
    const reason = json?.promptFeedback?.blockReason;
    throw new GeminiError(reason ? `Yêu cầu bị chặn: ${reason}` : 'Gemini không trả về kết quả.');
  }
  return cand.content?.parts || [];
}

function textOf(json: any): string {
  return parts(json)
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();
}

export async function generateText(
  apiKey: string,
  model: string,
  prompt: string,
  opts: { system?: string; search?: boolean; temperature?: number } = {},
): Promise<{ text: string; sources: Source[] }> {
  const body: any = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: opts.temperature ?? 0.8 },
  };
  if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };
  if (opts.search) body.tools = [{ google_search: {} }];
  const json = await post(apiKey, model, body);
  const chunks = json?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const c of chunks) {
    const uri = c?.web?.uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ uri, title: c.web.title || uri });
    }
  }
  return { text: textOf(json), sources };
}

export function parseJSON<T>(raw: string): T {
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) s = fence[1];
  try {
    return JSON.parse(s) as T;
  } catch {
    const start = s.search(/[[{]/);
    const end = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
    if (start >= 0 && end > start) return JSON.parse(s.slice(start, end + 1)) as T;
    throw new GeminiError('Không đọc được JSON từ Gemini. Thử lại lần nữa.');
  }
}

export type InputPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } }
  | { fileData: { fileUri: string; mimeType?: string } };

export async function generateJSON<T>(
  apiKey: string,
  model: string,
  prompt: string | InputPart[],
  schema: unknown,
  opts: { system?: string; temperature?: number } = {},
): Promise<T> {
  const body: any = {
    contents: [{ role: 'user', parts: typeof prompt === 'string' ? [{ text: prompt }] : prompt }],
    generationConfig: {
      temperature: opts.temperature ?? 0.7,
      responseMimeType: 'application/json',
      responseSchema: schema,
    },
  };
  if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };
  const json = await post(apiKey, model, body);
  return parseJSON<T>(textOf(json));
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function pcmToWav(pcm: Uint8Array<ArrayBuffer>, rate: number): Blob {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, pcm.length, true);
  return new Blob([header, pcm], { type: 'audio/wav' });
}

/** Gemini TTS → file WAV. */
export async function generateSpeech(
  apiKey: string,
  model: string,
  text: string,
  voice: string,
): Promise<{ blob: Blob; duration: number }> {
  const json = await post(apiKey, model, {
    contents: [{ parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
    },
  });
  const p = parts(json).find((x) => x.inlineData);
  if (!p?.inlineData) throw new GeminiError('Model TTS không trả về âm thanh.');
  const bytes = b64ToBytes(p.inlineData.data);
  const mime = p.inlineData.mimeType || '';
  if (/wav|mpeg|mp3|ogg/.test(mime)) {
    const blob = new Blob([bytes], { type: mime });
    return { blob, duration: 0 };
  }
  const rate = Number(mime.match(/rate=(\d+)/)?.[1] || 24000);
  return { blob: pcmToWav(bytes, rate), duration: bytes.length / 2 / rate };
}

/** Gemini image model → ảnh nền minh hoạ 2D. */
export async function generateImage(apiKey: string, model: string, prompt: string, aspect: string): Promise<Blob> {
  const base = { contents: [{ parts: [{ text: prompt }] }] };
  let json: any;
  try {
    json = await post(apiKey, model, {
      ...base,
      generationConfig: { responseModalities: ['IMAGE', 'TEXT'], imageConfig: { aspectRatio: aspect } },
    });
  } catch (e) {
    if (e instanceof GeminiError && e.status === 400) {
      json = await post(apiKey, model, { ...base, generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } });
    } else throw e;
  }
  const p = parts(json).find((x) => x.inlineData);
  if (!p?.inlineData) throw new GeminiError('Model ảnh không trả về hình. Hãy chọn model hỗ trợ tạo ảnh trong Cài đặt.');
  return new Blob([b64ToBytes(p.inlineData.data)], { type: p.inlineData.mimeType || 'image/png' });
}

export interface ModelInfo {
  id: string;
  label: string;
  methods: string[];
}

export async function listModels(apiKey: string): Promise<ModelInfo[]> {
  const res = await fetch(`${BASE}/models?pageSize=1000`, { headers: { 'x-goog-api-key': apiKey } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new GeminiError(json?.error?.message || `Lỗi ${res.status}`, res.status);
  return (json.models || []).map((m: any) => ({
    id: String(m.name).replace(/^models\//, ''),
    label: m.displayName || m.name,
    methods: m.supportedGenerationMethods || [],
  }));
}

/** Tải file lên Gemini Files API (multipart) và chờ tới khi sẵn sàng. */
export async function uploadFile(
  apiKey: string, blob: Blob, name: string, onStatus?: (s: string) => void,
): Promise<{ uri: string; mimeType: string }> {
  const boundary = 'wvs' + Math.random().toString(36).slice(2);
  const meta = JSON.stringify({ file: { display_name: name.slice(0, 100) } });
  const type = blob.type || 'video/mp4';
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`,
    blob,
    `\r\n--${boundary}--\r\n`,
  ]);
  onStatus?.(`Đang tải ${(blob.size / 1048576).toFixed(1)} MB lên Gemini…`);
  const res = await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=multipart', {
    method: 'POST',
    headers: { 'x-goog-api-key': apiKey, 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.file) throw new GeminiError(json?.error?.message || `Tải file lỗi ${res.status}`, res.status);
  let file = json.file;
  const started = Date.now();
  while (file.state === 'PROCESSING') {
    if (Date.now() - started > 10 * 60_000) throw new GeminiError('Gemini xử lý video quá lâu.');
    onStatus?.('Gemini đang xử lý video…');
    await new Promise((r) => setTimeout(r, 4000));
    const r = await fetch(`${BASE}/${file.name}`, { headers: { 'x-goog-api-key': apiKey } });
    file = await r.json();
  }
  if (file.state === 'FAILED') throw new GeminiError('Gemini không xử lý được video này.');
  return { uri: file.uri, mimeType: file.mimeType || type };
}
