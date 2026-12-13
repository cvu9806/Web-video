// Các bước AI của quy trình: nghiên cứu thị trường → đề tài → kịch bản → storyboard → giọng/ảnh → gói đăng tải
import { generateImage, generateJSON, generateSpeech, generateText } from './gemini';
import { mediaPut } from './db';
import {
  ACTIONS, CAMERAS, EXPRESSIONS, OVERLAY_STYLES, POSITIONS, PROP_ANIMS, PROP_POSITIONS, SETTINGS, TRANSITIONS,
  uid,
  type Channel, type Idea, type Project, type PublishMeta, type Research, type Scene, type Settings,
} from './types';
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

export async function runResearch(s: Settings, ch: Channel, p: Project, focus: string): Promise<Research> {
  const prompt = `Hãy nghiên cứu thị trường cho video sắp làm của kênh sau.

${channelBrief(ch)}
Định dạng video: ${fmt(p)}
${p.topic ? `Đề tài dự kiến: ${p.topic}` : ''}
${focus ? `Trọng tâm cần phân tích thêm: ${focus}` : ''}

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

export async function runScript(s: Settings, ch: Channel, p: Project): Promise<string> {
  const words = Math.round(p.targetSeconds * 2.5);
  const prompt = `Viết kịch bản video hoạt hình 2D.

${channelBrief(ch)}
Định dạng: ${fmt(p)} (khoảng ${words} từ lời đọc).
Đề tài: ${p.topic || p.title}
${p.angle ? `Góc tiếp cận: ${p.angle}` : ''}
${p.scriptNotes ? `Yêu cầu thêm: ${p.scriptNotes}` : ''}
${p.research ? `\nTóm tắt nghiên cứu thị trường (dùng để chọn hook, cấu trúc, từ khoá):\n${p.research.text.slice(0, 6000)}` : ''}

Yêu cầu định dạng:
- Viết bằng ${ch.language || 'Tiếng Việt'}.
- Chia thành các CẢNH, mỗi cảnh ghi: "CẢNH n – [bối cảnh, nhân vật, hành động hình ảnh]" rồi xuống dòng "LỜI: ..." (1–3 câu lời đọc/thoại, ghi rõ ai nói nếu là thoại nhân vật).
- Cảnh 1 là HOOK. Cảnh cuối là CTA.
- Mỗi cảnh khoảng 5–9 giây lời đọc. Không viết gì ngoài kịch bản.`;
  const { text } = await generateText(s.apiKey, s.textModel, prompt, { system: SYS_SCRIPT, temperature: 0.9 });
  return text;
}

export async function refineScript(s: Settings, ch: Channel, p: Project, instruction: string): Promise<string> {
  const { text } = await generateText(
    s.apiKey, s.textModel,
    `Đây là kịch bản hiện tại của kênh "${ch.name}":\n\n${p.script}\n\nHãy chỉnh sửa theo yêu cầu: ${instruction}\nGiữ nguyên định dạng CẢNH / LỜI. Chỉ trả về kịch bản đã sửa.`,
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

export async function runStoryboard(s: Settings, ch: Channel, p: Project): Promise<Scene[]> {
  const n = Math.max(3, Math.round(p.targetSeconds / 7));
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
- imagePrompt: mô tả bằng tiếng Anh ảnh nền không có người, không chữ, cho bối cảnh này.

KỊCH BẢN:
${p.script}`;
  const r = await generateJSON<{ scenes: any[] }>(s.apiKey, s.textModel, prompt, STORYBOARD_SCHEMA, { temperature: 0.5 });
  const scenes = normalizeScenes(r.scenes);
  if (scenes[0]) scenes[0].transition = 'none';
  return scenes;
}

export async function makeSceneVoice(s: Settings, scene: Scene): Promise<string> {
  const text = s.voiceStyle.trim() ? `${s.voiceStyle.trim()}: ${scene.narration}` : scene.narration;
  const { blob } = await generateSpeech(s.apiKey, s.ttsModel, text, s.voice);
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

export async function runMeta(s: Settings, ch: Channel, p: Project): Promise<PublishMeta> {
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
