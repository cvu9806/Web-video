// Dự án mẫu để dùng thử bộ dựng 2D khi chưa có API key
import { lookFromStyle, normalizeScenes } from './ai';
import { uid, type Channel, type Project, type StyleProfile } from './types';

export function demoData(): { channel: Channel; project: Project; style: StyleProfile } {
  const style = demoStyle();
  const channel: Channel = {
    id: uid(),
    name: 'Tiền Nhỏ Tư Duy Lớn',
    platform: 'youtube',
    url: '',
    niche: 'Tài chính cá nhân cho người trẻ',
    audience: 'Sinh viên và người mới đi làm 18–28 tuổi',
    language: 'Tiếng Việt',
    style: 'Hoạt hình 2D vui nhộn, giải thích dễ hiểu',
    frequency: '3 video/tuần',
    notes: 'Kênh mẫu để dùng thử',
    styleId: style.id,
    createdAt: Date.now(),
  };
  const m = { name: 'Minh', color: '#4f7cff' };
  const lan = { name: 'Lan', color: '#ff6b8b' };
  const scenes = normalizeScenes([
    {
      narration: 'Vì sao lương vừa về được ba ngày, ví của bạn đã trống trơn?',
      speaker: 'narrator', caption: '', setting: 'room', colors: ['#ffe3b3', '#d9a066', '#ff6b6b'],
      characters: [{ ...m, expression: 'surprised', action: 'idle', position: 'center' }],
      props: [{ emoji: '💸', position: 'left', animation: 'float' }, { emoji: '❓', position: 'right', animation: 'bounce' }],
      overlayText: 'Lương đi đâu hết?', overlayStyle: 'title', transition: 'none', camera: 'zoomIn', imagePrompt: '',
    },
    {
      narration: 'Minh vừa nhận lương. Trà sữa, áo mới, rồi thêm mấy món đồ sale nửa đêm.',
      speaker: 'narrator', caption: '', setting: 'street', colors: ['#9ad0ff', '#7c8796', '#8e7dff'],
      characters: [{ ...m, expression: 'happy', action: 'walk', position: 'center' }],
      props: [{ emoji: '🧋', position: 'left', animation: 'pop' }, { emoji: '🛍️', position: 'right', animation: 'pop' }],
      overlayText: 'Ngày 1', overlayStyle: 'label', transition: 'slide', camera: 'panRight', imagePrompt: '',
    },
    {
      narration: 'Minh ơi, cậu có biết quy tắc 50 30 20 không?',
      speaker: 'Lan', caption: '', setting: 'office', colors: ['#d8f3dc', '#95b8a3', '#2d6a4f'],
      characters: [
        { ...m, expression: 'thinking', action: 'idle', position: 'left' },
        { ...lan, expression: 'happy', action: 'talk', position: 'right' },
      ],
      props: [], overlayText: '50 / 30 / 20?', overlayStyle: 'bubble', transition: 'fade', camera: 'static', imagePrompt: '',
    },
    {
      narration: 'Năm mươi phần trăm cho nhu cầu thiết yếu, ba mươi cho mong muốn, hai mươi để tiết kiệm.',
      speaker: 'Lan', caption: '', setting: 'school', colors: ['#fff1d6', '#c9a27e', '#ffb703'],
      characters: [{ ...lan, expression: 'happy', action: 'point', position: 'right' }],
      props: [{ emoji: '🏠', position: 'top', animation: 'float' }, { emoji: '🎮', position: 'top', animation: 'float' }, { emoji: '🐷', position: 'top', animation: 'bounce' }],
      overlayText: '', overlayStyle: 'none', transition: 'zoom', camera: 'zoomIn', imagePrompt: '',
    },
    {
      narration: 'Ba tháng sau, Minh đã có quỹ dự phòng đầu tiên trong đời!',
      speaker: 'narrator', caption: '', setting: 'park', colors: ['#a0e7ff', '#7bd389', '#ffd166'],
      characters: [
        { ...m, expression: 'happy', action: 'jump', position: 'left' },
        { ...lan, expression: 'happy', action: 'wave', position: 'right' },
      ],
      props: [{ emoji: '💰', position: 'center', animation: 'spin' }],
      overlayText: 'Quỹ dự phòng ✓', overlayStyle: 'title', transition: 'fade', camera: 'shake', imagePrompt: '',
    },
    {
      narration: 'Bạn đang chia lương theo cách nào? Bình luận cho mình biết và đăng ký kênh nhé!',
      speaker: 'narrator', caption: '', setting: 'abstract', colors: ['#7f5af0', '#2cb67d', '#ffd803'],
      characters: [{ ...m, expression: 'happy', action: 'wave', position: 'center' }],
      props: [{ emoji: '👍', position: 'left', animation: 'bounce' }, { emoji: '🔔', position: 'right', animation: 'pop' }],
      overlayText: 'Đăng ký kênh!', overlayStyle: 'title', transition: 'zoom', camera: 'zoomIn', imagePrompt: '',
    },
  ]);
  const project: Project = {
    id: uid(),
    channelId: channel.id,
    title: 'Quy tắc 50/30/20 – lương về là hết?',
    status: 'storyboard',
    aspect: '16:9',
    targetSeconds: 45,
    publishDate: '',
    topic: 'Quy tắc 50/30/20 giúp người trẻ không cháy túi',
    angle: 'Kể chuyện nhân vật Minh tiêu hết lương rồi được Lan chỉ cách',
    scriptNotes: '',
    script: scenes.map((s, i) => `CẢNH ${i + 1} – ${s.setting}\nLỜI: ${s.narration}`).join('\n\n'),
    scenes,
    styleId: style.id,
    look: lookFromStyle(style),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  return { channel, project, style };
}

/** Phong cách mẫu minh hoạ (dữ liệu ví dụ, không phải kết quả phân tích video thật). */
export function demoStyle(): StyleProfile {
  return {
    id: uid(),
    name: 'Kể chuyện tài chính 2 nhân vật (ví dụ)',
    source: { kind: 'file', ref: 'vi-du-minh-hoa.mp4', mode: 'video' },
    createdAt: Date.now(),
    summary: 'Hoạt hình 2D phẳng, một nhân vật mắc lỗi tài chính và một nhân vật hướng dẫn. Câu hỏi gây tò mò ở giây đầu, chữ lớn màu vàng nhấn ý chính, nhịp cắt nhanh.',
    niche: 'Tài chính cá nhân', audience: 'Người trẻ 18–28', language: 'Tiếng Việt',
    aspect: '16:9', durationSec: 45, avgSceneSec: 6,
    hook: { text: 'Vì sao lương vừa về ba ngày đã hết?', technique: 'Câu hỏi chạm nỗi đau chung + biểu cảm bất ngờ', seconds: 3 },
    structure: [
      { start: '0:00', end: '0:04', section: 'Hook', purpose: 'Câu hỏi chạm nỗi đau' },
      { start: '0:04', end: '0:15', section: 'Vấn đề', purpose: 'Nhân vật mắc lỗi, khán giả thấy mình trong đó' },
      { start: '0:15', end: '0:32', section: 'Giải pháp', purpose: 'Nhân vật hướng dẫn giải thích quy tắc đơn giản' },
      { start: '0:32', end: '0:40', section: 'Kết quả', purpose: 'Thay đổi tích cực, cảm xúc vui' },
      { start: '0:40', end: '0:45', section: 'CTA', purpose: 'Câu hỏi bình luận + đăng ký' },
    ],
    scriptStyle: {
      tone: 'Thân thiện, hài hước nhẹ', pointOfView: 'Người dẫn ngôi thứ ba + thoại nhân vật', sentenceStyle: 'Câu ngắn, nhiều câu hỏi',
      wordsPerMinute: 160, catchphrases: ['Bạn có thấy quen không?', 'Bí quyết nằm ở…'], ctaStyle: 'Hỏi ý kiến người xem rồi mời đăng ký',
    },
    visualStyle: {
      artStyle: 'Flat 2D vector, viền đen dày', palette: ['#ffe3b3', '#4f7cff', '#ff6b8b', '#ffd84d', '#2cb67d'],
      characterDesign: 'Đầu tròn, thân đơn giản, màu áo nhận diện', backgrounds: 'Nội thất và đường phố đơn giản, màu pastel',
      textOverlays: 'Chữ lớn in hoa vàng viền đen ở phần trên', transitions: 'Trượt và mờ dần', cameraMotion: 'Zoom chậm ở ý chính',
      captionStyle: 'Phụ đề tô từng từ màu vàng',
    },
    audioStyle: { voice: 'Nữ trẻ, vui tươi, tốc độ nhanh', music: 'Lo-fi vui nhẹ', sfx: 'Tiếng pop khi hiện chữ' },
    retention: ['Câu hỏi mở ở giây đầu', 'Đổi cảnh mỗi ~6 giây', 'Biểu cảm nhân vật cường điệu', 'Chữ lớn nhấn con số'],
    scenes: [
      { time: '0:00', visual: 'Nhân vật ngạc nhiên trong phòng', narration: 'Câu hỏi về lương', emotion: 'bất ngờ' },
      { time: '0:15', visual: 'Hai nhân vật ở văn phòng', narration: 'Giới thiệu quy tắc', emotion: 'tò mò' },
    ],
    strengths: ['Hook ngắn, dễ đồng cảm', 'Nhân vật dễ nhớ'],
    improvements: ['Thêm con số cụ thể', 'CTA rõ hơn'],
    recipe: '1. Mở bằng câu hỏi chạm nỗi đau.\n2. Cho nhân vật A mắc lỗi điển hình.\n3. Nhân vật B giải thích 1 quy tắc đơn giản.\n4. Minh hoạ bằng emoji và chữ lớn.\n5. Kết quả tích cực.\n6. Hỏi người xem + mời đăng ký.',
    engine: {
      settings: ['room', 'office', 'street', 'park'], palette: ['#ffe3b3', '#d9a066', '#ffd84d', '#4f7cff'],
      characters: [{ name: 'Minh', color: '#4f7cff', role: 'người mắc lỗi' }, { name: 'Lan', color: '#ff6b8b', role: 'người hướng dẫn' }],
      overlayStyle: 'title', transitions: ['fade', 'slide'], cameras: ['zoomIn', 'static'], captionStyle: 'highlight', voice: 'Leda',
    },
    transcript: '(ví dụ minh hoạ)',
  };
}
