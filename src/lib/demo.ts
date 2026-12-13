// Dự án mẫu để dùng thử bộ dựng 2D khi chưa có API key
import { normalizeScenes } from './ai';
import { uid, type Channel, type Project } from './types';

export function demoData(): { channel: Channel; project: Project } {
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
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  return { channel, project };
}
