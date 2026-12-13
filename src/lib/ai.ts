// Các bước AI của quy trình: nghiên cứu thị trường → đề tài → kịch bản → storyboard → giọng/ảnh → gói đăng tải
import { generateImage, generateJSON, generateSpeech, generateText } from './gemini';
import { mediaPut } from './db';
import {
  ACTIONS, CAMERAS, EXPRESSIONS, OVERLAY_STYLES, POSITIONS, PROP_ANIMS, PROP_POSITIONS, SETTINGS, TRANSITIONS,
  CAPTION_STYLES, DEFAULT_LOOK, VOICES, VOICE_DESC, uid,
  type Aspect, type Channel, type Idea, type Look, type Project, type PublishMeta, type Research, type Scene,
  type ScriptReview, type Settings, type StyleProfile,
} from './types';
import { buildVideoParts, normalizeYoutube, type VideoSource } from './videoInput';
import { PLATFORM_LABEL } from './types';

function channelBrief(ch: Channel): string {
  return [
    `Tên kênh: ${ch.name}`,
    `Nền tảng: ${PLATFORM_LABEL[ch.platform]}`,
    `Ngách/chủ đề: ${ch.niche || '(chưa rõ)'}`,
    `Khán giả mục tiêu: ${ch.audience || '(chưa rõ)'}`,
    `Ngôn ngữ nội dung: ${ch.language || 'Tiếng Việt'}`,
    `Phong cách: ${ch.style || 'hoạt hình 2D, dễ hiểu, cuốn hút'}`,
    ch.url ? `Link kênh: ${ch.url}` : '',
    ch.notes ? `Ghi chú: ${ch.notes}` : '',
  ].filter(Boolean).join('\n');
}

const fmt = (p: Project) =>
  `${p.aspect === '9:16' ? 'Video dọc 9:16 (Shorts/Reels/TikTok)' : 'Video ngang 16:9 (YouTube)'}, dài khoảng ${p.targetSeconds} giây`;

const SYS_RESEARCH =
  'Bạn là chuyên gia nghiên cứu thị trường nội dung video và chiến lược tăng trưởng kênh. Phân tích dựa trên dữ liệu thực tế, cụ thể, có số liệu khi có thể. Trả lời bằng tiếng Việt, định dạng Markdown rõ ràng.';

export async function runResearch(s: Settings, ch: Channel, p: Project, focus: string, style?: StyleProfile): Promise<Research> {
  const prompt = `Hãy nghiên cứu thị trường cho video sắp làm của kênh sau.

${channelBrief(ch)}
Định dạng video: ${fmt(p)}
${p.topic ? `Đề tài dự kiến: ${p.topic}` : ''}
${focus ? `Trọng tâm cần phân tích thêm: ${focus}` : ''}
${style ? `\nVideo sẽ làm theo phong cách tham chiếu "${style.name}" (${style.summary}). Hãy đánh giá thêm định dạng này còn cơ hội không, đối thủ nào đang làm format tương tự, và đề tài nào hợp với format này.` : ''}

Báo cáo gồm các mục:
## 1. Xu hướng hiện tại trong ngách
Chủ đề, format, độ dài đang được xem nhiều gần đây; mùa vụ/sự kiện sắp tới có thể khai thác.
## 2. Đối thủ và video nổi bật
Các kênh/video tiêu biểu, điểm mạnh về hook, tiêu đề, thumbnail, nhịp kể chuyện.
## 3. Insight khán giả
Họ tìm kiếm gì, nỗi đau/thắc mắc, bình luận thường gặp, lý do xem hết video.
## 4. Khoảng trống cơ hội
Những góc tiếp cận còn ít người làm mà kênh này có lợi thế.
## 5. Khuyến nghị cho video 2D
Hook 3 giây đầu, cấu trúc, nhịp cảnh, CTA, từ khóa SEO nên dùng.
## 6. 10 đề tài đề xuất
Mỗi đề tài: tiêu đề, góc tiếp cận, câu hook mở đầu, vì sao có tiềm năng.`;
  const { text, sources } = await generateText(s.apiKey, s.textModel, prompt, {
    system: SYS_RESEARCH,
    search: s.useSearch,
    temperature: 0.6,
  });
  const ideas = await extractIdeas(s, ch, text);
  return { focus, text, sources, ideas, at: Date.now() };
}

async function extractIdeas(s: Settings, ch: Channel, research: string): Promise<Idea[]> {
  const schema = {
    type: 'OBJECT',
    properties: {
      ideas: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' }, angle: { type: 'STRING' }, hook: { type: 'STRING' }, why: { type: 'STRING' },
          },
          required: ['title', 'angle', 'hook', 'why'],
        },
      },
    },
    required: ['ideas'],
  };
  const r = await generateJSON<{ ideas: Idea[] }>(
    s.apiKey, s.textModel,
    `Từ báo cáo nghiên cứu dưới đây, trích ra danh sách đề tài video (tối đa 10), viết bằng ${ch.language || 'Tiếng Việt'}. Mỗi đề tài có title (tiêu đề hấp dẫn), angle (góc tiếp cận), hook (câu mở đầu 1 câu), why (lý do có tiềm năng, ngắn).\n\n---\n${research}`,
    schema, { temperature: 0.4 },
  );
  return r.ideas || [];
}

const SYS_SCRIPT =
  'Bạn là biên kịch video hoạt hình 2D cho mạng xã hội. Kịch bản phải có hook mạnh trong 3 giây đầu, nhịp nhanh, mỗi đoạn tạo tò mò cho đoạn sau, lời thoại tự nhiên như người thật nói, kết thúc bằng CTA khéo léo.';

export async function runScript(s: Settings, ch: Channel, p: Project, style?: StyleProfile): Promise<string> {
  const wpm = style?.scriptStyle.wordsPerMinute || 150;
  const words = Math.round((p.targetSeconds * wpm) / 60);
  const prompt = `Viết kịch bản video hoạt hình 2D.

${channelBrief(ch)}
Định dạng: ${fmt(p)} (khoảng ${words} từ lời đọc).
Đề tài: ${p.topic || p.title}
${p.angle ? `Góc tiếp cận: ${p.angle}` : ''}
${p.scriptNotes ? `Yêu cầu thêm: ${p.scriptNotes}` : ''}
${p.research ? `\nTóm tắt nghiên cứu thị trường (dùng để chọn hook, cấu trúc, từ khoá):\n${p.research.text.slice(0, 6000)}` : ''}
${style ? `\n${styleGuide(style)}\nHãy viết theo đúng phong cách trên (cấu trúc, kỹ thuật hook, giọng văn, nhịp câu, cách giữ chân, CTA) và làm tốt hơn ở các điểm cần cải thiện. TUYỆT ĐỐI không sao chép lời thoại, câu chữ hay nội dung riêng của video mẫu — chỉ học phong cách, nội dung phải hoàn toàn mới theo đề tài.` : ''}

Yêu cầu định dạng:
- Viết bằng ${ch.language || 'Tiếng Việt'}.
- Chia thành các CẢNH, mỗi cảnh ghi: "CẢNH n – [bối cảnh, nhân vật, hành động hình ảnh]" rồi xuống dòng "LỜI: ..." (1–3 câu lời đọc/thoại, ghi rõ ai nói nếu là thoại nhân vật).
- Cảnh 1 là HOOK. Cảnh cuối là CTA.
- Mỗi cảnh khoảng ${style ? Math.round(style.avgSceneSec) || 6 : '5–9'} giây lời đọc. Không viết gì ngoài kịch bản.`;
  const { text } = await generateText(s.apiKey, s.textModel, prompt, { system: SYS_SCRIPT, temperature: 0.9 });
  return text;
}

export async function refineScript(s: Settings, ch: Channel, p: Project, instruction: string, style?: StyleProfile): Promise<string> {
  const { text } = await generateText(
    s.apiKey, s.textModel,
    `Đây là kịch bản hiện tại của kênh "${ch.name}":\n\n${p.script}\n\nHãy chỉnh sửa theo yêu cầu: ${instruction}\n${style ? styleGuide(style) + '\n' : ''}Giữ nguyên định dạng CẢNH / LỜI. Chỉ trả về kịch bản đã sửa.`,
    { system: SYS_SCRIPT, temperature: 0.8 },
  );
  return text;
}

const STR = { type: 'STRING' };
const en = (values: readonly string[]) => ({ type: 'STRING', enum: [...values] });

const STORYBOARD_SCHEMA = {
  type: 'OBJECT',
  properties: {
    scenes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          narration: STR,
          speaker: STR,
          caption: STR,
          setting: en(SETTINGS),
          colors: { type: 'ARRAY', items: STR },
          characters: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: STR, color: STR, expression: en(EXPRESSIONS), action: en(ACTIONS), position: en(POSITIONS),
              },
              required: ['name', 'color', 'expression', 'action', 'position'],
            },
          },
          props: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { emoji: STR, position: en(PROP_POSITIONS), animation: en(PROP_ANIMS) },
              required: ['emoji', 'position', 'animation'],
            },
          },
          overlayText: STR,
          overlayStyle: en(OVERLAY_STYLES),
          transition: en(TRANSITIONS),
          camera: en(CAMERAS),
          imagePrompt: STR,
        },
        required: [
          'narration', 'speaker', 'caption', 'setting', 'colors', 'characters', 'props',
          'overlayText', 'overlayStyle', 'transition', 'camera', 'imagePrompt',
        ],
      },
    },
  },
  required: ['scenes'],
};

const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T =>
  list.includes(v as T) ? (v as T) : d;
const hex = (c: unknown, d: string) => (typeof c === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : d);

export function normalizeScenes(raw: any[]): Scene[] {
  return (raw || []).map((r: any) => ({
    id: uid(),
    narration: String(r.narration || ''),
    speaker: String(r.speaker || 'narrator'),
    caption: String(r.caption || ''),
    setting: pick(r.setting, SETTINGS, 'abstract'),
    colors: [hex(r.colors?.[0], '#8ec5ff'), hex(r.colors?.[1], '#e0c3fc'), hex(r.colors?.[2], '#ffb86b')],
    characters: (r.characters || []).slice(0, 3).map((c: any) => ({
      name: String(c.name || 'Nhân vật'),
      color: hex(c.color, '#4f7cff'),
      expression: pick(c.expression, EXPRESSIONS, 'neutral'),
      action: pick(c.action, ACTIONS, 'idle'),
      position: pick(c.position, POSITIONS, 'center'),
    })),
    props: (r.props || []).slice(0, 4).map((x: any) => ({
      emoji: String(x.emoji || '⭐').slice(0, 4),
      position: pick(x.position, PROP_POSITIONS, 'top'),
      animation: pick(x.animation, PROP_ANIMS, 'float'),
    })),
    overlayText: String(r.overlayText || ''),
    overlayStyle: pick(r.overlayStyle, OVERLAY_STYLES, 'none'),
    transition: pick(r.transition, TRANSITIONS, 'fade'),
    camera: pick(r.camera, CAMERAS, 'static'),
    imagePrompt: String(r.imagePrompt || ''),
  }));
}

export async function runStoryboard(s: Settings, ch: Channel, p: Project, style?: StyleProfile): Promise<Scene[]> {
  const n = Math.max(3, Math.round(p.targetSeconds / (style?.avgSceneSec || 7)));
  const e = style?.engine;
  const styleRules = e
    ? `\nPHONG CÁCH THAM CHIẾU "${style!.name}" — bám sát:
- Bối cảnh ưu tiên: ${e.settings.join(', ')}.
- Bảng màu chủ đạo (dùng cho colors): ${e.palette.join(', ')}.
- Dàn nhân vật (giữ đúng màu áo): ${e.characters.map((c) => `${c.name} (${c.role}, ${c.color})`).join('; ') || 'tuỳ kịch bản'}.
- Kiểu chữ trên hình hay dùng: ${e.overlayStyle}. Chuyển cảnh: ${e.transitions.join(', ')}. Máy quay: ${e.cameras.join(', ')}.
- Hình ảnh: ${style!.visualStyle.artStyle}; ${style!.visualStyle.backgrounds}; chữ: ${style!.visualStyle.textOverlays}.
- Mỗi cảnh khoảng ${Math.round(style!.avgSceneSec)} giây.`
    : '';
  const prompt = `Chuyển kịch bản sau thành storyboard cho bộ dựng hoạt hình 2D tự động (khoảng ${n} cảnh, ${fmt(p)}).

Quy tắc cho từng trường:
- narration: lời đọc đúng như kịch bản (ngôn ngữ ${ch.language || 'Tiếng Việt'}), 1–3 câu.
- speaker: "narrator" nếu là người dẫn, hoặc đúng tên nhân vật đang nói.
- caption: không dùng (để chuỗi rỗng) trừ khi cần chú thích riêng.
- setting: chọn bối cảnh phù hợp nhất trong danh sách.
- colors: 3 mã màu hex [màu trời/tường, màu nền đất/sàn, màu nhấn] hài hoà theo cảm xúc cảnh.
- characters: 0–3 nhân vật. Cùng một nhân vật phải giữ nguyên tên và màu áo ở mọi cảnh. Chọn expression, action đúng cảm xúc; position khác nhau nếu nhiều nhân vật. Nhân vật đang nói nên có action "talk" (trừ khi đang làm hành động khác).
- props: 0–3 emoji minh hoạ ý chính của cảnh (ví dụ 💰 📱 ❓ 🔥).
- overlayText: chữ lớn trên màn hình (tối đa 6 từ) cho ý quan trọng, hoặc rỗng. overlayStyle: "title" cho hook/ý chính, "label" cho nhãn nhỏ, "bubble" cho bong bóng thoại, "none" nếu không có.
- transition: cảnh đầu dùng "none". camera: thay đổi để tạo nhịp (zoomIn cho hook/cao trào, shake cho bất ngờ).
- imagePrompt: mô tả bằng tiếng Anh ảnh nền không có người, không chữ, cho bối cảnh này${style ? ` theo phong cách: ${style.visualStyle.artStyle}` : ''}.
${styleRules}

KỊCH BẢN:
${p.script}`;
  const r = await generateJSON<{ scenes: any[] }>(s.apiKey, s.textModel, prompt, STORYBOARD_SCHEMA, { temperature: 0.5 });
  const scenes = normalizeScenes(r.scenes);
  if (scenes[0]) scenes[0].transition = 'none';
  return scenes;
}

export async function makeSceneVoice(s: Settings, scene: Scene, look?: Look): Promise<string> {
  const text = s.voiceStyle.trim() ? `${s.voiceStyle.trim()}: ${scene.narration}` : scene.narration;
  const { blob } = await generateSpeech(s.apiKey, s.ttsModel, text, look?.voice || s.voice);
  const id = 'aud_' + uid();
  await mediaPut(id, blob);
  return id;
}

export async function makeSceneImage(s: Settings, scene: Scene, aspect: string): Promise<string> {
  const prompt = `${scene.imagePrompt || scene.setting}. Style: ${s.imageStyle}. Leave the lower third simple so cartoon characters can stand there.`;
  const blob = await generateImage(s.apiKey, s.imageModel, prompt, aspect);
  const id = 'img_' + uid();
  await mediaPut(id, blob);
  return id;
}

export async function runMeta(s: Settings, ch: Channel, p: Project, style?: StyleProfile): Promise<PublishMeta> {
  const schema = {
    type: 'OBJECT',
    properties: {
      titles: { type: 'ARRAY', items: STR },
      description: STR,
      tags: { type: 'ARRAY', items: STR },
      thumbnailText: STR,
      thumbnailPrompt: STR,
      pinnedComment: STR,
    },
    required: ['titles', 'description', 'tags', 'thumbnailText', 'thumbnailPrompt', 'pinnedComment'],
  };
  return generateJSON<PublishMeta>(
    s.apiKey, s.textModel,
    `Tạo gói đăng tải cho video trên ${PLATFORM_LABEL[ch.platform]}.
${channelBrief(ch)}
Đề tài: ${p.topic || p.title}
${p.research ? `Từ khoá & insight từ nghiên cứu:\n${p.research.text.slice(0, 3000)}\n` : ''}
Kịch bản:
${p.script.slice(0, 5000)}
${style ? `\nVideo theo phong cách "${style.name}": ${style.summary}. Hook mẫu: ${style.hook.technique}.\n` : ''}
Yêu cầu (ngôn ngữ ${ch.language || 'Tiếng Việt'}): titles = 10 tiêu đề tối ưu CTR (dưới 70 ký tự), description = mô tả chuẩn SEO có đoạn mở hấp dẫn${ch.platform === 'youtube' ? ' và mốc thời gian' : ''}, tags = 15 thẻ/hashtag, thumbnailText = chữ trên thumbnail (tối đa 4 từ), thumbnailPrompt = prompt tiếng Anh để AI vẽ thumbnail 2D, pinnedComment = bình luận ghim kêu gọi tương tác.`,
    schema, { temperature: 0.8 },
  );
}

export async function makeThumbnail(s: Settings, meta: PublishMeta, aspect: string): Promise<string> {
  const blob = await generateImage(
    s.apiKey, s.imageModel,
    `${meta.thumbnailPrompt}. Style: bold flat 2D cartoon, high contrast, expressive character, YouTube thumbnail. Large text "${meta.thumbnailText}".`,
    aspect,
  );
  const id = 'thumb_' + uid();
  await mediaPut(id, blob);
  return id;
}

// ---------------- Phong cách & bóc tách video ----------------

export function styleGuide(st: StyleProfile): string {
  return `HƯỚNG DẪN PHONG CÁCH "${st.name}" (bóc tách từ video mẫu):
- Tóm tắt: ${st.summary}
- Hook: ${st.hook.technique} (hook mẫu dài ~${st.hook.seconds}s)
- Cấu trúc: ${st.structure.map((x) => `${x.section} (${x.purpose})`).join(' → ')}
- Giọng văn: ${st.scriptStyle.tone}; ngôi kể: ${st.scriptStyle.pointOfView}; câu: ${st.scriptStyle.sentenceStyle}; ~${st.scriptStyle.wordsPerMinute} từ/phút
- Câu cửa miệng/kiểu diễn đạt: ${st.scriptStyle.catchphrases.join(' | ') || '—'}
- CTA: ${st.scriptStyle.ctaStyle}
- Kỹ thuật giữ chân: ${st.retention.join('; ')}
- Nhịp: trung bình ${st.avgSceneSec}s/cảnh
- Cần làm tốt hơn video mẫu: ${st.improvements.join('; ')}
- Công thức: ${st.recipe}`;
}

const STYLE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: STR, summary: STR, niche: STR, audience: STR, language: STR,
    aspect: en(['16:9', '9:16']),
    durationSec: { type: 'NUMBER' }, avgSceneSec: { type: 'NUMBER' },
    hook: { type: 'OBJECT', properties: { text: STR, technique: STR, seconds: { type: 'NUMBER' } }, required: ['text', 'technique', 'seconds'] },
    structure: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { start: STR, end: STR, section: STR, purpose: STR }, required: ['start', 'end', 'section', 'purpose'] },
    },
    scriptStyle: {
      type: 'OBJECT',
      properties: {
        tone: STR, pointOfView: STR, sentenceStyle: STR, wordsPerMinute: { type: 'NUMBER' },
        catchphrases: { type: 'ARRAY', items: STR }, ctaStyle: STR,
      },
      required: ['tone', 'pointOfView', 'sentenceStyle', 'wordsPerMinute', 'catchphrases', 'ctaStyle'],
    },
    visualStyle: {
      type: 'OBJECT',
      properties: {
        artStyle: STR, palette: { type: 'ARRAY', items: STR }, characterDesign: STR, backgrounds: STR,
        textOverlays: STR, transitions: STR, cameraMotion: STR, captionStyle: STR,
      },
      required: ['artStyle', 'palette', 'characterDesign', 'backgrounds', 'textOverlays', 'transitions', 'cameraMotion', 'captionStyle'],
    },
    audioStyle: { type: 'OBJECT', properties: { voice: STR, music: STR, sfx: STR }, required: ['voice', 'music', 'sfx'] },
    retention: { type: 'ARRAY', items: STR },
    scenes: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { time: STR, visual: STR, narration: STR, emotion: STR }, required: ['time', 'visual', 'narration', 'emotion'] },
    },
    strengths: { type: 'ARRAY', items: STR },
    improvements: { type: 'ARRAY', items: STR },
    recipe: STR,
    engine: {
      type: 'OBJECT',
      properties: {
        settings: { type: 'ARRAY', items: en(SETTINGS) },
        palette: { type: 'ARRAY', items: STR },
        characters: {
          type: 'ARRAY',
          items: { type: 'OBJECT', properties: { name: STR, color: STR, role: STR }, required: ['name', 'color', 'role'] },
        },
        overlayStyle: en(OVERLAY_STYLES),
        transitions: { type: 'ARRAY', items: en(TRANSITIONS) },
        cameras: { type: 'ARRAY', items: en(CAMERAS) },
        captionStyle: en(CAPTION_STYLES),
        voice: en(VOICES),
      },
      required: ['settings', 'palette', 'characters', 'overlayStyle', 'transitions', 'cameras', 'captionStyle', 'voice'],
    },
    transcript: STR,
  },
  required: [
    'name', 'summary', 'niche', 'audience', 'language', 'aspect', 'durationSec', 'avgSceneSec', 'hook', 'structure',
    'scriptStyle', 'visualStyle', 'audioStyle', 'retention', 'scenes', 'strengths', 'improvements', 'recipe', 'engine', 'transcript',
  ],
};

export async function analyzeVideo(
  s: Settings, src: VideoSource, notes: string, onStatus: (msg: string) => void,
): Promise<StyleProfile> {
  const { parts, mode, note } = await buildVideoParts(s.apiKey, src, onStatus);
  onStatus('Gemini đang xem và bóc tách video (có thể mất 1–3 phút)…');
  const voices = VOICES.map((v) => `${v} (${VOICE_DESC[v]})`).join(', ');
  const prompt = `Bạn là chuyên gia phân tích video viral và đạo diễn hoạt hình. Hãy BÓC TÁCH video mẫu này thật chi tiết để một đội sản xuất có thể làm video MỚI có cùng phong cách (không sao chép nội dung).
${note ? `\nLưu ý đầu vào: ${note}\n` : ''}${notes ? `\nNgười dùng muốn chú ý: ${notes}\n` : ''}
Trả lời bằng tiếng Việt (trừ transcript giữ nguyên ngôn ngữ gốc). Yêu cầu từng trường:
- name: tên ngắn gọn cho phong cách (3–6 từ). summary: 2–3 câu mô tả format.
- aspect, durationSec (tổng thời lượng), avgSceneSec (độ dài trung bình mỗi cảnh/cú cắt, giây).
- hook: câu/khoảnh khắc mở đầu, kỹ thuật hook (gây tò mò, phản trực giác, câu hỏi, đặt cược…), số giây.
- structure: các phần theo mốc thời gian mm:ss và mục đích.
- scriptStyle: giọng văn, ngôi kể, kiểu câu, tốc độ từ/phút, câu cửa miệng, kiểu CTA.
- visualStyle: phong cách vẽ, palette (mã hex các màu chủ đạo), thiết kế nhân vật, kiểu nền, chữ trên màn hình, chuyển cảnh, chuyển động máy quay, kiểu phụ đề.
- audioStyle: giọng đọc (giới tính, độ tuổi, cảm xúc, tốc độ), nhạc nền, hiệu ứng âm thanh.
- retention: các kỹ thuật giữ chân người xem cụ thể (pattern interrupt, open loop, đếm ngược…).
- scenes: phân rã từng cảnh chính (time mm:ss, visual, narration tóm tắt, emotion).
- strengths: điểm mạnh; improvements: điểm có thể làm tốt hơn.
- recipe: "công thức" từng bước để làm video mới cùng phong cách (5–10 dòng).
- engine: ánh xạ sang bộ dựng 2D của chúng ta: settings (bối cảnh gần nhất), palette (4–6 mã hex), characters (nhân vật định kỳ với màu áo hex và vai trò), overlayStyle, transitions, cameras, captionStyle (box=hộp nền, outline=chữ viền, highlight=karaoke tô từ, pop=chữ to nảy kiểu Shorts), voice (chọn giọng gần nhất trong: ${voices}).
- transcript: lời thoại/lời đọc nghe được (hoặc chữ trên hình nếu không có âm thanh), tối đa ~1500 từ.`;
  const raw = await generateJSON<Omit<StyleProfile, 'id' | 'source' | 'createdAt'>>(
    s.apiKey, s.textModel, [...parts, { text: prompt }], STYLE_SCHEMA, { temperature: 0.3 },
  );
  const e = raw.engine || ({} as StyleProfile['engine']);
  return {
    ...raw,
    id: uid(),
    createdAt: Date.now(),
    source: src.kind === 'youtube'
      ? { kind: 'youtube', ref: normalizeYoutube(src.url) || src.url, mode }
      : { kind: 'file', ref: src.file.name, mode },
    aspect: (raw.aspect === '9:16' ? '9:16' : '16:9') as Aspect,
    durationSec: Number(raw.durationSec) || 60,
    avgSceneSec: Math.min(20, Math.max(1.5, Number(raw.avgSceneSec) || 6)),
    retention: raw.retention || [],
    strengths: raw.strengths || [],
    improvements: raw.improvements || [],
    structure: raw.structure || [],
    scenes: raw.scenes || [],
    engine: {
      settings: (e.settings || []).filter((x) => SETTINGS.includes(x)),
      palette: (e.palette || []).map((c) => hex(c, '')).filter(Boolean),
      characters: (e.characters || []).slice(0, 4).map((c) => ({ ...c, color: hex(c.color, '#4f7cff') })),
      overlayStyle: pick(e.overlayStyle, OVERLAY_STYLES, 'title'),
      transitions: (e.transitions || []).filter((x) => TRANSITIONS.includes(x)),
      cameras: (e.cameras || []).filter((x) => CAMERAS.includes(x)),
      captionStyle: pick(e.captionStyle, CAPTION_STYLES, 'box'),
      voice: pick(e.voice, VOICES, 'Kore'),
    },
  };
}

/** Độ "nổi" của màu để làm chữ nhấn: sáng vừa đủ và có độ bão hoà, không quá gần trắng/đen. */
function vividness(c: string) {
  let h = c.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return -1;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum < 0.3 || lum > 0.92) return -1;
  return (max - min) + lum * 0.5;
}

/** Giao diện video gợi ý từ phong cách */
export function lookFromStyle(st: StyleProfile, base?: Look): Look {
  const pal = [...new Set([...st.engine.palette, ...st.visualStyle.palette])].filter((c) => vividness(c) >= 0);
  pal.sort((a, b) => vividness(b) - vividness(a));
  return {
    ...DEFAULT_LOOK,
    ...base,
    captionStyle: st.engine.captionStyle,
    highlightColor: pal[0] || DEFAULT_LOOK.highlightColor,
    titleColor: pal[1] || pal[0] || DEFAULT_LOOK.titleColor,
    voice: st.engine.voice,
  };
}

// ---------------- Chấm điểm & tự cải tiến kịch bản ----------------

export async function reviewScript(
  s: Settings, ch: Channel, p: Project, style?: StyleProfile,
): Promise<{ review: ScriptReview; improved: string }> {
  const schema = {
    type: 'OBJECT',
    properties: {
      score: { type: 'NUMBER' },
      verdict: STR,
      criteria: {
        type: 'ARRAY',
        items: { type: 'OBJECT', properties: { name: STR, score: { type: 'NUMBER' }, note: STR }, required: ['name', 'score', 'note'] },
      },
      issues: { type: 'ARRAY', items: STR },
      improvedScript: STR,
    },
    required: ['score', 'verdict', 'criteria', 'issues', 'improvedScript'],
  };
  const r = await generateJSON<{ score: number; verdict: string; criteria: ScriptReview['criteria']; issues: string[]; improvedScript: string }>(
    s.apiKey, s.textModel,
    `Bạn là biên tập viên nội dung viral khó tính. Chấm điểm kịch bản video sau (thang 0–10) cho kênh:
${channelBrief(ch)}
Định dạng: ${fmt(p)}. Đề tài: ${p.topic || p.title}
${p.research ? `Insight nghiên cứu thị trường:\n${p.research.text.slice(0, 3000)}\n` : ''}${style ? styleGuide(style) + '\n' : ''}
Tiêu chí (criteria): Hook 3 giây đầu; Giữ chân & nhịp; Rõ ràng & giá trị; Phù hợp khán giả${style ? '; Đúng phong cách mẫu' : ''}; Độ dài phù hợp; CTA.
issues: các vấn đề cụ thể cần sửa. improvedScript: bản kịch bản đã sửa hết các vấn đề, giữ định dạng CẢNH / LỜI, cùng ngôn ngữ.

KỊCH BẢN:
${p.script}`,
    schema, { temperature: 0.5 },
  );
  return {
    review: { score: r.score, verdict: r.verdict, criteria: r.criteria || [], issues: r.issues || [], at: Date.now() },
    improved: r.improvedScript,
  };
}
