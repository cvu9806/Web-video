export type Platform = 'youtube' | 'tiktok' | 'facebook' | 'instagram' | 'other';
export type Status = 'idea' | 'research' | 'script' | 'storyboard' | 'video' | 'published';
export type Aspect = '16:9' | '9:16';

export const STATUS_LABEL: Record<Status, string> = {
  idea: 'Ý tưởng',
  research: 'Đã nghiên cứu',
  script: 'Có kịch bản',
  storyboard: 'Có storyboard',
  video: 'Đã dựng video',
  published: 'Đã đăng',
};

export const PLATFORM_LABEL: Record<Platform, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  instagram: 'Instagram',
  other: 'Khác',
};

export interface Channel {
  id: string;
  name: string;
  platform: Platform;
  url: string;
  niche: string;
  audience: string;
  language: string;
  style: string;
  frequency: string;
  notes: string;
  createdAt: number;
}

export interface Idea {
  title: string;
  angle: string;
  hook: string;
  why: string;
}

export interface Source {
  title: string;
  uri: string;
}

export interface Research {
  focus: string;
  text: string;
  sources: Source[];
  ideas: Idea[];
  at: number;
}

export type Expression = 'neutral' | 'happy' | 'sad' | 'angry' | 'surprised' | 'thinking';
export type Action = 'idle' | 'talk' | 'walk' | 'jump' | 'wave' | 'point';
export type Pos = 'left' | 'center' | 'right';
export type PropPos = Pos | 'top';
export type PropAnim = 'float' | 'bounce' | 'spin' | 'pop' | 'none';
export type Setting = 'room' | 'street' | 'office' | 'school' | 'park' | 'night' | 'space' | 'abstract';
export type Transition = 'fade' | 'slide' | 'zoom' | 'none';
export type Camera = 'static' | 'zoomIn' | 'panLeft' | 'panRight' | 'shake';
export type OverlayStyle = 'none' | 'title' | 'label' | 'bubble';

export const EXPRESSIONS: Expression[] = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'thinking'];
export const ACTIONS: Action[] = ['idle', 'talk', 'walk', 'jump', 'wave', 'point'];
export const POSITIONS: Pos[] = ['left', 'center', 'right'];
export const PROP_POSITIONS: PropPos[] = ['left', 'center', 'right', 'top'];
export const PROP_ANIMS: PropAnim[] = ['float', 'bounce', 'spin', 'pop', 'none'];
export const SETTINGS: Setting[] = ['room', 'street', 'office', 'school', 'park', 'night', 'space', 'abstract'];
export const TRANSITIONS: Transition[] = ['fade', 'slide', 'zoom', 'none'];
export const CAMERAS: Camera[] = ['static', 'zoomIn', 'panLeft', 'panRight', 'shake'];
export const OVERLAY_STYLES: OverlayStyle[] = ['none', 'title', 'label', 'bubble'];

export const SETTING_LABEL: Record<Setting, string> = {
  room: 'Phòng/nhà', street: 'Đường phố', office: 'Văn phòng', school: 'Lớp học',
  park: 'Công viên', night: 'Ban đêm', space: 'Vũ trụ', abstract: 'Trừu tượng',
};

export interface SceneCharacter {
  name: string;
  color: string;
  expression: Expression;
  action: Action;
  position: Pos;
}

export interface SceneProp {
  emoji: string;
  position: PropPos;
  animation: PropAnim;
}

export interface Scene {
  id: string;
  narration: string;
  speaker: string;
  caption: string;
  setting: Setting;
  colors: string[];
  characters: SceneCharacter[];
  props: SceneProp[];
  overlayText: string;
  overlayStyle: OverlayStyle;
  transition: Transition;
  camera: Camera;
  imagePrompt: string;
  imageId?: string;
  audioId?: string;
}

export interface PublishMeta {
  titles: string[];
  description: string;
  tags: string[];
  thumbnailText: string;
  thumbnailPrompt: string;
  pinnedComment: string;
  thumbnailImageId?: string;
}

export interface Project {
  id: string;
  channelId: string;
  title: string;
  status: Status;
  aspect: Aspect;
  targetSeconds: number;
  publishDate: string;
  research?: Research;
  topic: string;
  angle: string;
  scriptNotes: string;
  script: string;
  scenes: Scene[];
  meta?: PublishMeta;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  apiKey: string;
  textModel: string;
  ttsModel: string;
  imageModel: string;
  voice: string;
  voiceStyle: string;
  useSearch: boolean;
  imageStyle: string;
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: '',
  textModel: 'gemini-2.5-flash',
  ttsModel: 'gemini-2.5-flash-preview-tts',
  imageModel: 'gemini-2.5-flash-image',
  voice: 'Kore',
  voiceStyle: '',
  useSearch: true,
  imageStyle: 'flat 2D vector illustration, cartoon background, soft colors, no text, no people',
};

export const VOICES = [
  'Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Leda', 'Orus', 'Zephyr', 'Callirrhoe', 'Autonoe',
  'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome', 'Algenib', 'Rasalgethi',
  'Laomedeia', 'Achernar', 'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird',
  'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat',
];

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
