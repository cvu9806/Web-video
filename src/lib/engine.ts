// Bộ dựng hoạt hình 2D vẽ bằng canvas: bối cảnh, nhân vật, đạo cụ emoji, chữ, phụ đề, chuyển cảnh, máy quay.
import { DEFAULT_LOOK, type Aspect, type Look, type Scene, type SceneCharacter, type SceneProp } from './types';

export interface Assets {
  images: Map<string, HTMLImageElement>;
  audio: Map<string, AudioBuffer>;
}
export interface TimelineItem {
  scene: Scene;
  index: number;
  start: number;
  end: number;
  speech: number; // thời lượng lời đọc
}

export const TRANS = 0.5;
const PAD = 0.4;

export function dims(aspect: Aspect) {
  return aspect === '9:16' ? { W: 720, H: 1280 } : { W: 1280, H: 720 };
}

export function estimateSpeech(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2.2, words / 2.7 + 0.3);
}

export function buildTimeline(scenes: Scene[], audio: Map<string, AudioBuffer>): TimelineItem[] {
  let t = 0;
  return scenes.map((scene, index) => {
    const buf = scene.audioId ? audio.get(scene.audioId) : undefined;
    const speech = buf ? buf.duration : estimateSpeech(scene.narration);
    const item = { scene, index, start: t, end: t + speech + PAD, speech };
    t = item.end;
    return item;
  });
}

export const totalDuration = (tl: TimelineItem[]) => (tl.length ? tl[tl.length - 1].end : 0);

// ---------- tiện ích ----------
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeBack = (x: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function toRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n) || h.length !== 6) return [128, 160, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** amt > 0 làm sáng, < 0 làm tối */
export function shade(hex: string, amt: number) {
  const [r, g, b] = toRgb(hex);
  const f = (c: number) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
const rgba = (hex: string, a: number) => {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

const FONT = '"Be Vietnam Pro", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const OUTLINE = '#1f2433';

interface Layout {
  W: number; H: number; groundY: number; S: number; portrait: boolean;
}
function layout(W: number, H: number): Layout {
  const portrait = H > W;
  return portrait
    ? { W, H, portrait, groundY: H * 0.76, S: W * 0.62 }
    : { W, H, portrait, groundY: H * 0.84, S: H * 0.56 };
}

// ---------- bối cảnh ----------
function vgrad(ctx: CanvasRenderingContext2D, y0: number, y1: number, c0: string, c1: string) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x, y, s * 0.5, 0, Math.PI * 2);
  ctx.arc(x + s * 0.5, y - s * 0.2, s * 0.6, 0, Math.PI * 2);
  ctx.arc(x + s * 1.1, y, s * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function tree(ctx: CanvasRenderingContext2D, x: number, gy: number, s: number, c: string) {
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(x - s * 0.06, gy - s * 0.5, s * 0.12, s * 0.5);
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, gy - s * 0.65, s * 0.32, 0, Math.PI * 2);
  ctx.arc(x - s * 0.22, gy - s * 0.48, s * 0.22, 0, Math.PI * 2);
  ctx.arc(x + s * 0.22, gy - s * 0.48, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function stars(ctx: CanvasRenderingContext2D, L: Layout, t: number, seed: number, n: number, maxY: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * L.W, y = r() * maxY, s = 1 + r() * 2.2, ph = r() * 6;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + ph));
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSetting(ctx: CanvasRenderingContext2D, L: Layout, scene: Scene, t: number, seed: number) {
  const { W, H, groundY } = L;
  const [c0, c1, c2] = scene.colors;
  const r = rng(seed);
  const floorY = groundY - L.S * 0.06;
  switch (scene.setting) {
    case 'room':
    case 'office':
    case 'school': {
      ctx.fillStyle = vgrad(ctx, 0, floorY, shade(c0, 0.25), c0);
      ctx.fillRect(0, 0, W, floorY);
      ctx.fillStyle = vgrad(ctx, floorY, H, c1, shade(c1, -0.25));
      ctx.fillRect(0, floorY, W, H - floorY);
      ctx.fillStyle = shade(c1, -0.35);
      ctx.fillRect(0, floorY - H * 0.012, W, H * 0.012);
      if (scene.setting === 'school') {
        const bx = W * 0.18, by = H * 0.08, bw = W * 0.64, bh = floorY * 0.48;
        ctx.fillStyle = '#7b5536';
        rrect(ctx, bx - 10, by - 10, bw + 20, bh + 20, 10); ctx.fill();
        ctx.fillStyle = '#2f5d4a';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const y = by + bh * (0.2 + i * 0.2);
          ctx.beginPath();
          ctx.moveTo(bx + bw * 0.08, y);
          ctx.lineTo(bx + bw * (0.3 + r() * 0.55), y);
          ctx.stroke();
        }
      } else {
        // cửa sổ
        const wx = W * 0.07, wy = H * 0.1, ww = W * (L.portrait ? 0.36 : 0.2), wh = floorY * 0.42;
        ctx.fillStyle = vgrad(ctx, wy, wy + wh, '#9fd8ff', '#e8f6ff');
        ctx.fillRect(wx, wy, ww, wh);
        cloud(ctx, wx + ((t * 12) % (ww + 60)) - 40, wy + wh * 0.35, ww * 0.12);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.beginPath();
        ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
        ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
        ctx.stroke();
        if (scene.setting === 'office') {
          // đồng hồ
          const cx = W * 0.82, cy = H * 0.16, cr = Math.min(W, H) * 0.06;
          ctx.fillStyle = '#fff'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          const a = t * 0.8;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(a) * cr * 0.8, cy - Math.cos(a) * cr * 0.8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cr * 0.45, cy); ctx.stroke();
          // bàn làm việc + màn hình
          const dx = W * (L.portrait ? 0.55 : 0.68), dw = W * (L.portrait ? 0.4 : 0.26), dy = floorY - H * 0.16;
          ctx.fillStyle = '#c98b55'; ctx.fillRect(dx, dy, dw, H * 0.03);
          ctx.fillStyle = '#9c6a3f'; ctx.fillRect(dx + dw * 0.08, dy, dw * 0.06, H * 0.16); ctx.fillRect(dx + dw * 0.86, dy, dw * 0.06, H * 0.16);
          ctx.fillStyle = '#2b2f3a'; rrect(ctx, dx + dw * 0.3, dy - H * 0.13, dw * 0.42, H * 0.12, 6); ctx.fill();
          ctx.fillStyle = rgba(c2, 0.9); ctx.fillRect(dx + dw * 0.33, dy - H * 0.12, dw * 0.36, H * 0.095);
        } else {
          // tranh + cây cảnh
          const px = W * (L.portrait ? 0.62 : 0.74), py = H * 0.12, pw = W * (L.portrait ? 0.26 : 0.14), ph = floorY * 0.26;
          ctx.fillStyle = '#fff'; rrect(ctx, px, py, pw, ph, 6); ctx.fill();
          ctx.fillStyle = rgba(c2, 0.85); ctx.beginPath(); ctx.moveTo(px + 10, py + ph - 10); ctx.lineTo(px + pw * 0.45, py + ph * 0.3); ctx.lineTo(px + pw - 10, py + ph - 10); ctx.fill();
          const kx = W * 0.92, ky = floorY;
          ctx.fillStyle = '#c4683f'; ctx.beginPath(); ctx.moveTo(kx - 26, ky - 50); ctx.lineTo(kx + 26, ky - 50); ctx.lineTo(kx + 18, ky); ctx.lineTo(kx - 18, ky); ctx.fill();
          ctx.fillStyle = '#3f9b5b';
          for (let i = 0; i < 5; i++) {
            ctx.save(); ctx.translate(kx, ky - 50); ctx.rotate(-0.8 + i * 0.4 + Math.sin(t + i) * 0.04);
            ctx.beginPath(); ctx.ellipse(0, -40, 12, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          }
        }
      }
      break;
    }
    case 'street': {
      ctx.fillStyle = vgrad(ctx, 0, floorY, shade(c0, 0.3), c0);
      ctx.fillRect(0, 0, W, floorY);
      cloud(ctx, ((t * 15 + W * 0.2) % (W + 200)) - 100, H * 0.12, W * 0.04);
      let x = -20;
      while (x < W) {
        const bw = W * (0.08 + r() * 0.08), bh = floorY * (0.35 + r() * 0.45);
        ctx.fillStyle = shade(c2, -0.2 - r() * 0.35);
        ctx.fillRect(x, floorY - bh, bw, bh);
        ctx.fillStyle = 'rgba(255,240,180,0.85)';
        for (let wy = floorY - bh + 14; wy < floorY - 24; wy += 26)
          for (let wx = x + 10; wx < x + bw - 16; wx += 22) if (r() > 0.35) ctx.fillRect(wx, wy, 10, 14);
        x += bw + 6;
      }
      ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, floorY, W, H * 0.03);
      ctx.fillStyle = '#4a4f59'; ctx.fillRect(0, floorY + H * 0.03, W, H);
      ctx.fillStyle = '#f5f5f5';
      const off = (t * 160) % 120;
      for (let dx = -off; dx < W; dx += 120) ctx.fillRect(dx, H - (H - floorY) * 0.35, 60, 6);
      break;
    }
    case 'park': {
      ctx.fillStyle = vgrad(ctx, 0, floorY, shade(c0, 0.35), c0);
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.arc(W * 0.85, H * 0.13, Math.min(W, H) * 0.07, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) cloud(ctx, ((t * (10 + i * 5) + i * W * 0.4) % (W + 200)) - 100, H * (0.08 + i * 0.07), W * 0.035);
      ctx.fillStyle = shade(c1, 0.15);
      ctx.beginPath(); ctx.ellipse(W * 0.25, floorY + 20, W * 0.45, H * 0.16, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = shade(c1, 0.05);
      ctx.beginPath(); ctx.ellipse(W * 0.8, floorY + 20, W * 0.5, H * 0.2, 0, Math.PI, 0); ctx.fill();
      tree(ctx, W * 0.1, floorY, L.S * 0.9, shade(c1, -0.25));
      tree(ctx, W * 0.9, floorY, L.S * 1.1, shade(c1, -0.3));
      ctx.fillStyle = vgrad(ctx, floorY, H, c1, shade(c1, -0.3));
      ctx.fillRect(0, floorY, W, H - floorY);
      break;
    }
    case 'night': {
      ctx.fillStyle = vgrad(ctx, 0, floorY, '#0b1030', shade(c0, -0.45));
      ctx.fillRect(0, 0, W, H);
      stars(ctx, L, t, seed, 80, floorY * 0.8);
      ctx.fillStyle = '#fff6d0';
      ctx.beginPath(); ctx.arc(W * 0.8, H * 0.14, Math.min(W, H) * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b1030';
      ctx.beginPath(); ctx.arc(W * 0.8 + 18, H * 0.14 - 10, Math.min(W, H) * 0.055, 0, Math.PI * 2); ctx.fill();
      let x = 0;
      while (x < W) {
        const bw = W * (0.1 + r() * 0.1), bh = floorY * (0.18 + r() * 0.25);
        ctx.fillStyle = '#151a3a';
        ctx.fillRect(x, floorY - bh, bw, bh);
        ctx.beginPath(); ctx.moveTo(x - 6, floorY - bh); ctx.lineTo(x + bw / 2, floorY - bh - bw * 0.35); ctx.lineTo(x + bw + 6, floorY - bh); ctx.fill();
        if (r() > 0.3) { ctx.fillStyle = '#ffd36b'; ctx.fillRect(x + bw * 0.35, floorY - bh * 0.6, bw * 0.3, bh * 0.25); }
        x += bw + 10;
      }
      ctx.fillStyle = shade(c1, -0.6); ctx.fillRect(0, floorY, W, H - floorY);
      break;
    }
    case 'space': {
      ctx.fillStyle = vgrad(ctx, 0, H, '#05060f', shade(c0, -0.6));
      ctx.fillRect(0, 0, W, H);
      stars(ctx, L, t, seed, 140, H);
      const pr = Math.min(W, H) * 0.16, px = W * 0.78, py = H * 0.28 + Math.sin(t * 0.5) * 8;
      ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(px + pr * 0.3, py + pr * 0.2, pr * 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgba(c0, 0.9); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.6, pr * 0.35, -0.3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = vgrad(ctx, floorY, H, shade(c1, -0.3), shade(c1, -0.6));
      ctx.beginPath(); ctx.ellipse(W / 2, H + H * 0.2, W * 0.9, H - floorY + H * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = vgrad(ctx, 0, H, c0, c1);
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) {
        const x = r() * W, y = r() * H, s = Math.min(W, H) * (0.05 + r() * 0.12), sp = 0.3 + r() * 0.6;
        ctx.fillStyle = rgba(i % 2 ? c2 : '#ffffff', 0.18 + r() * 0.15);
        ctx.beginPath();
        ctx.arc(x + Math.sin(t * sp + i) * 30, y + Math.cos(t * sp + i) * 30, s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, floorY, W, H - floorY);
    }
  }
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number, p: number) {
  const s = Math.max(W / img.width, H / img.height) * (1.04 + p * 0.06);
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (W - w) / 2 - p * W * 0.02, (H - h) / 2, w, h);
}

// ---------- nhân vật ----------
function drawCharacter(
  ctx: CanvasRenderingContext2D, cx: number, groundY: number, S: number, ch: SceneCharacter, t: number, talking: boolean, seed: number,
  facing = 1,
) {
  const ph = (seed % 100) / 13;
  const body = ch.color;
  const skin = '#f7d2b4';
  const hair = shade(body, -0.65);
  const lw = Math.max(2, S * 0.018);
  let yOff = 0, xOff = 0;
  switch (ch.action) {
    case 'walk': xOff = Math.sin(t * 0.9 + ph) * S * 0.22; yOff = -Math.abs(Math.sin(t * 6 + ph)) * S * 0.03; break;
    case 'jump': yOff = -Math.max(0, Math.sin(t * 3.4 + ph)) * S * 0.25; break;
    case 'talk': yOff = Math.sin(t * 3 + ph) * S * 0.008; break;
    default: yOff = Math.sin(t * 2 + ph) * S * 0.006;
  }
  const x = cx + xOff, gy = groundY + yOff;
  const hipY = gy - S * 0.3, shY = hipY - S * 0.3, hr = S * 0.17, headY = shY - hr * 0.95;

  // bóng đổ
  const lift = clamp(-yOff / (S * 0.25));
  ctx.fillStyle = `rgba(0,0,0,${0.22 - lift * 0.12})`;
  ctx.beginPath(); ctx.ellipse(x, groundY + 2, S * 0.18 * (1 - lift * 0.4), S * 0.035, 0, 0, Math.PI * 2); ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // chân
  const swing = ch.action === 'walk' ? Math.sin(t * 6 + ph) : 0;
  for (const side of [-1, 1]) {
    const fx = x + side * S * 0.07 + swing * side * S * 0.08;
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = S * 0.085;
    ctx.beginPath(); ctx.moveTo(x + side * S * 0.06, hipY); ctx.lineTo(fx, gy - S * 0.02); ctx.stroke();
    ctx.strokeStyle = '#2d3550'; ctx.lineWidth = S * 0.085 - lw * 2;
    ctx.beginPath(); ctx.moveTo(x + side * S * 0.06, hipY); ctx.lineTo(fx, gy - S * 0.02); ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.ellipse(fx + side * S * 0.02, gy - S * 0.01, S * 0.055, S * 0.028, 0, 0, Math.PI * 2); ctx.fill();
  }
  // tay (góc tính từ phương thẳng đứng, dương = hướng ra ngoài)
  const armAngle = (side: number) => {
    const right = side === facing; // tay phía hướng vào giữa khung
    switch (ch.action) {
      case 'talk': return 0.35 + Math.max(0, Math.sin(t * 4 + side * 1.3 + ph)) * 0.7;
      case 'walk': return 0.2 + Math.sin(t * 6 + (right ? Math.PI : 0)) * 0.25;
      case 'jump': return 2.5 + Math.sin(t * 6) * 0.15;
      case 'wave': return right ? 2.55 + Math.sin(t * 9) * 0.35 : 0.2;
      case 'point': return right ? 1.55 : 0.25;
      default: return 0.18 + Math.sin(t * 2 + side) * 0.03;
    }
  };
  const L = S * 0.25;
  const drawArm = (side: number) => {
    const a = armAngle(side);
    const sx = x + side * S * 0.13, sy = shY + S * 0.05;
    const ex = sx + side * Math.sin(a) * L, ey = sy + Math.cos(a) * L;
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = S * 0.07;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = body; ctx.lineWidth = S * 0.07 - lw * 2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = skin; ctx.strokeStyle = OUTLINE; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(ex, ey, S * 0.04, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  };
  // thân
  ctx.fillStyle = body; ctx.strokeStyle = OUTLINE; ctx.lineWidth = lw;
  rrect(ctx, x - S * 0.15, shY, S * 0.3, hipY - shY + S * 0.05, S * 0.09); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rrect(ctx, x - S * 0.11, shY + S * 0.04, S * 0.06, (hipY - shY) * 0.6, S * 0.03); ctx.fill();
  drawArm(-1); drawArm(1);

  // đầu
  ctx.fillStyle = skin; ctx.strokeStyle = OUTLINE; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(x, headY, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(x, headY, hr + lw / 2, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(x + hr * 0.4, headY - hr * 0.35, x - hr * 0.2, headY - hr * 0.45);
  ctx.quadraticCurveTo(x - hr * 0.7, headY - hr * 0.35, x - hr, headY - hr * 0.1);
  ctx.fill();

  // mặt
  const ex = hr * 0.38, ey = headY + hr * 0.05;
  const blink = (t + ph) % 3.6 < 0.13;
  const e = ch.expression;
  ctx.fillStyle = OUTLINE; ctx.strokeStyle = OUTLINE; ctx.lineWidth = lw * 1.1;
  const look = e === 'thinking' ? -hr * 0.1 : 0;
  for (const side of [-1, 1]) {
    const px = x + side * ex, py = ey + look;
    if (blink) {
      ctx.beginPath(); ctx.moveTo(px - hr * 0.1, py); ctx.lineTo(px + hr * 0.1, py); ctx.stroke();
    } else if (e === 'happy' && !talking) {
      ctx.beginPath(); ctx.arc(px, py + hr * 0.05, hr * 0.1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else if (e === 'surprised') {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, hr * 0.13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = OUTLINE; ctx.beginPath(); ctx.arc(px, py, hr * 0.06, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(px + (e === 'thinking' ? hr * 0.04 : 0), py, hr * 0.065, hr * 0.09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + hr * 0.02, py - hr * 0.03, hr * 0.025, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = OUTLINE;
    }
    // lông mày
    const by = py - hr * 0.22;
    ctx.beginPath();
    if (e === 'angry') { ctx.moveTo(px - side * hr * 0.14, by - hr * 0.06); ctx.lineTo(px + side * hr * 0.12, by + hr * 0.04); }
    else if (e === 'sad') { ctx.moveTo(px - side * hr * 0.14, by + hr * 0.04); ctx.lineTo(px + side * hr * 0.12, by - hr * 0.05); }
    else if (e === 'surprised') { ctx.arc(px, by - hr * 0.02, hr * 0.12, Math.PI * 1.15, Math.PI * 1.85); }
    else if (e === 'thinking' && side > 0) { ctx.moveTo(px - hr * 0.12, by - hr * 0.08); ctx.lineTo(px + hr * 0.12, by - hr * 0.02); }
    else { ctx.moveTo(px - hr * 0.11, by); ctx.lineTo(px + hr * 0.11, by); }
    ctx.stroke();
  }
  // má hồng
  if (e === 'happy' || e === 'surprised') {
    ctx.fillStyle = 'rgba(255,110,120,0.35)';
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + side * hr * 0.6, ey + hr * 0.28, hr * 0.13, hr * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // miệng
  const my = headY + hr * 0.48;
  if (talking) {
    const open = hr * (0.05 + Math.abs(Math.sin(t * 13 + ph)) * 0.14 * (0.6 + 0.4 * Math.sin(t * 5.3)));
    ctx.fillStyle = '#7a2a33';
    ctx.beginPath(); ctx.ellipse(x, my, hr * 0.17, Math.max(hr * 0.03, open), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath();
    switch (e) {
      case 'happy': ctx.arc(x, my - hr * 0.12, hr * 0.22, Math.PI * 0.2, Math.PI * 0.8); break;
      case 'sad': ctx.arc(x, my + hr * 0.16, hr * 0.18, Math.PI * 1.2, Math.PI * 1.8); break;
      case 'angry': ctx.moveTo(x - hr * 0.16, my + hr * 0.02); ctx.lineTo(x + hr * 0.16, my - hr * 0.02); break;
      case 'surprised': ctx.ellipse(x, my, hr * 0.09, hr * 0.12, 0, 0, Math.PI * 2); break;
      case 'thinking': ctx.moveTo(x - hr * 0.05, my); ctx.lineTo(x + hr * 0.14, my - hr * 0.04); break;
      default: ctx.moveTo(x - hr * 0.12, my); ctx.quadraticCurveTo(x, my + hr * 0.06, x + hr * 0.12, my);
    }
    ctx.stroke();
  }
  // bong bóng suy nghĩ
  if (e === 'thinking') {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = lw * 0.8;
    const k = (t * 1.5) % 3;
    [0, 1, 2].forEach((i) => {
      if (k < i) return;
      ctx.beginPath(); ctx.arc(x + hr * (1.0 + i * 0.35), headY - hr * (0.9 + i * 0.45), hr * (0.08 + i * 0.05), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }
  if (e === 'angry') {
    ctx.strokeStyle = '#e0364f'; ctx.lineWidth = lw * 1.2;
    const vx = x + hr * 0.75, vy = headY - hr * 0.75, s = hr * 0.18 * (1 + Math.sin(t * 8) * 0.15);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath(); ctx.moveTo(vx + dx * s * 0.3, vy + dy * s); ctx.quadraticCurveTo(vx + dx * s * 0.3, vy + dy * s * 0.3, vx + dx * s, vy + dy * s * 0.3); ctx.stroke();
    }
  }
  if (e === 'sad') {
    ctx.fillStyle = '#6ec6ff';
    const dy = ((t * 0.8 + ph) % 1) * hr * 0.5;
    ctx.beginPath(); ctx.ellipse(x - ex, ey + hr * 0.2 + dy, hr * 0.04, hr * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  }
  return { headX: x, headTop: headY - hr };
}

function charX(L: Layout, chars: SceneCharacter[], i: number) {
  const base = { left: 0.24, center: 0.5, right: 0.76 }[chars[i].position];
  const same = chars.filter((c, j) => j < i && c.position === chars[i].position).length;
  return L.W * (base + same * 0.13);
}

function propXY(L: Layout, p: SceneProp, i: number) {
  const x = { left: 0.15, center: 0.5, right: 0.85, top: 0.32 + i * 0.18 }[p.position];
  const y = p.position === 'top' ? (L.portrait ? 0.28 : 0.2) : L.portrait ? 0.42 : 0.36;
  return { x: L.W * x, y: L.H * y };
}

function drawProp(ctx: CanvasRenderingContext2D, L: Layout, p: SceneProp, i: number, lt: number) {
  const { x, y } = propXY(L, p, i);
  const size = Math.min(L.W, L.H) * 0.13;
  const appear = easeBack(clamp((lt - 0.15 - i * 0.12) / 0.45));
  if (appear <= 0) return;
  ctx.save();
  let dy = 0, rot = 0, sc = 1;
  switch (p.animation) {
    case 'float': dy = Math.sin(lt * 2.2 + i) * size * 0.12; rot = Math.sin(lt * 1.6 + i) * 0.08; break;
    case 'bounce': dy = -Math.abs(Math.sin(lt * 4 + i)) * size * 0.3; break;
    case 'spin': rot = lt * 2.2; break;
    case 'pop': sc = 1 + Math.max(0, Math.sin(lt * 5)) * 0.12; break;
  }
  ctx.translate(x, y + dy);
  ctx.rotate(rot);
  ctx.scale(sc * appear, sc * appear);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.font = `${size}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.emoji, 0, size * 0.05);
  ctx.restore();
}

function drawOverlay(ctx: CanvasRenderingContext2D, L: Layout, scene: Scene, lt: number, bubbleAt: { x: number; y: number } | undefined, look: Look) {
  const text = scene.overlayText.trim();
  if (!text || scene.overlayStyle === 'none') return;
  const p = clamp((lt - 0.1) / 0.45);
  if (p <= 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (scene.overlayStyle === 'title') {
    const fs = L.W * (L.portrait ? 0.085 : 0.058);
    ctx.font = `900 ${fs}px ${FONT}`;
    const lines = wrap(ctx, text.toUpperCase(), L.W * 0.86);
    const s = easeBack(p);
    ctx.translate(L.W / 2, L.H * (L.portrait ? 0.14 : 0.15));
    ctx.scale(s, s);
    ctx.rotate(Math.sin(lt * 2) * 0.015);
    lines.forEach((ln, i) => {
      const y = (i - (lines.length - 1) / 2) * fs * 1.1;
      ctx.lineWidth = fs * 0.22; ctx.strokeStyle = OUTLINE; ctx.strokeText(ln, 0, y);
      ctx.fillStyle = i % 2 ? '#ffffff' : look.titleColor; ctx.fillText(ln, 0, y);
    });
  } else if (scene.overlayStyle === 'label') {
    const fs = L.W * (L.portrait ? 0.045 : 0.03);
    ctx.font = `800 ${fs}px ${FONT}`;
    const w = ctx.measureText(text).width + fs * 1.4;
    const x = L.W * 0.05 - (1 - easeOut(p)) * (w + 40);
    ctx.fillStyle = scene.colors[2];
    rrect(ctx, x, L.H * 0.06, w, fs * 1.8, fs * 0.5); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    ctx.lineWidth = fs * 0.15; ctx.strokeText(text, x + fs * 0.7, L.H * 0.06 + fs * 0.9);
    ctx.fillText(text, x + fs * 0.7, L.H * 0.06 + fs * 0.9);
  } else {
    const fs = L.W * (L.portrait ? 0.05 : 0.03);
    ctx.font = `800 ${fs}px ${FONT}`;
    const lines = wrap(ctx, text, L.W * 0.36);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs * 1.4;
    const h = lines.length * fs * 1.25 + fs * 0.9;
    const ax = bubbleAt?.x ?? L.W / 2, ay = (bubbleAt?.y ?? L.H * 0.4) - 14;
    const bx = clamp(ax - w / 2 + w * 0.25, 10, L.W - w - 10), by = Math.max(10, ay - h - 30);
    const s = easeBack(p);
    ctx.translate(ax, ay); ctx.scale(s, s); ctx.translate(-ax, -ay);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4;
    rrect(ctx, bx, by, w, h, fs * 0.6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax - 12, by + h - 2); ctx.lineTo(ax, ay); ctx.lineTo(ax + 14, by + h - 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(ax - 10, by + h - 6, 22, 6);
    ctx.fillStyle = OUTLINE;
    lines.forEach((ln, i) => ctx.fillText(ln, bx + w / 2, by + fs * 0.45 + fs * 1.25 * (i + 0.5)));
  }
  ctx.restore();
}

/** Vẽ một cảnh tại thời điểm cục bộ lt (giây). */
export function drawScene(
  ctx: CanvasRenderingContext2D, W: number, H: number, scene: Scene, lt: number, speech: number, assets: Assets, index: number,
  look: Look = DEFAULT_LOOK,
) {
  const L = layout(W, H);
  const seed = hashStr(scene.id) + index;
  const dur = speech + PAD;
  const p = clamp(lt / dur);
  ctx.save();
  // máy quay
  const cam = scene.camera;
  const zoom = cam === 'zoomIn' ? 1 + 0.1 * easeInOut(p) : cam === 'panLeft' || cam === 'panRight' ? 1.08 : 1;
  let dx = 0, dy = 0;
  if (cam === 'panLeft') dx = (0.5 - p) * W * 0.06;
  if (cam === 'panRight') dx = (p - 0.5) * W * 0.06;
  if (cam === 'shake') {
    const k = Math.max(0, 1 - lt * 1.5);
    dx = Math.sin(lt * 50) * 12 * k; dy = Math.cos(lt * 43) * 9 * k;
  }
  ctx.translate(W / 2 + dx, H * 0.55 + dy);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -H * 0.55);

  const img = scene.imageId ? assets.images.get(scene.imageId) : undefined;
  if (img) {
    drawCover(ctx, img, W, H, p);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(0, L.groundY - 4, W, H - L.groundY + 4);
  } else drawSetting(ctx, L, scene, lt, seed);

  scene.props.forEach((pr, i) => drawProp(ctx, L, pr, i, lt));

  const talkingName = scene.speaker.trim().toLowerCase();
  let bubbleAt: { x: number; y: number } | undefined;
  scene.characters.forEach((c, i) => {
    const enter = easeOut(clamp(lt / 0.5));
    const talking = c.name.trim().toLowerCase() === talkingName && lt < speech;
    const mouth = talking || (c.action === 'talk' && talkingName === 'narrator' && scene.characters.length === 1 && lt < speech);
    const cx = charX(L, scene.characters, i) + (1 - enter) * (c.position === 'left' ? -1 : 1) * W * 0.08;
    const r = drawCharacter(ctx, cx, L.groundY, L.S, c, lt, mouth, seed + i * 31, cx > W * 0.55 ? -1 : 1);
    if (talking || (!bubbleAt && i === 0)) bubbleAt = { x: r.headX, y: r.headTop };
  });
  ctx.restore();
  drawOverlay(ctx, L, scene, lt, bubbleAt, look);
}

function captionChunks(text: string, portrait: boolean) {
  const words = text.split(/\s+/).filter(Boolean);
  const n = portrait ? 5 : 9;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += n) chunks.push(words.slice(i, i + n).join(' '));
  return chunks;
}

function drawCaption(ctx: CanvasRenderingContext2D, W: number, H: number, item: TimelineItem, lt: number, look: Look) {
  const text = (item.scene.caption || item.scene.narration).trim();
  if (!text || lt > item.speech + 0.2) return;
  const portrait = H > W;
  const style = look.captionStyle;
  const pop = style === 'pop';
  const words = text.split(/\s+/).filter(Boolean);
  const n = pop ? (portrait ? 3 : 4) : portrait ? 5 : 9;
  // vị trí từ hiện tại theo tỉ lệ ký tự
  const totalChars = words.reduce((a, w) => a + w.length + 1, 0);
  const target = clamp(lt / item.speech) * totalChars;
  let acc = 0, wi = 0;
  for (; wi < words.length - 1; wi++) {
    acc += words[wi].length + 1;
    if (acc > target) break;
  }
  const c0 = Math.floor(wi / n) * n;
  const chunk = words.slice(c0, c0 + n);
  const active = wi - c0;
  const fs = W * (portrait ? 0.056 : 0.032) * look.captionScale * (pop ? 1.45 : 1);
  ctx.save();
  ctx.font = `${pop ? 900 : 800} ${fs}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lines = wrap(ctx, (pop ? chunk.join(' ').toUpperCase() : chunk.join(' ')), W * 0.84).map((l) => l.split(' '));
  const lh = fs * 1.3;
  const y0 = (portrait ? H * 0.86 : H * 0.9) - (portrait ? 0 : (lines.length - 1) * lh);
  const space = ctx.measureText(' ').width * (pop ? 1.8 : 1);
  const widths = lines.map((ws) => ws.reduce((a, w) => a + ctx.measureText(w).width, 0) + space * (ws.length - 1));
  if (style === 'box') {
    const bw = Math.max(...widths) + fs * 1.2;
    ctx.fillStyle = 'rgba(15,18,30,0.72)';
    rrect(ctx, W / 2 - bw / 2, y0 - lh / 2 - fs * 0.25, bw, lines.length * lh + fs * 0.5, fs * 0.4);
    ctx.fill();
  }
  let k = 0;
  const popIn = pop ? easeBack(clamp((lt - (c0 / Math.max(1, words.length)) * item.speech) / 0.18)) : 1;
  lines.forEach((ws, li) => {
    let x = W / 2 - widths[li] / 2;
    const y = y0 + li * lh;
    ws.forEach((w) => {
      const ww = ctx.measureText(w).width;
      const isActive = k === active && style !== 'box';
      const color = (style === 'highlight' || pop) && isActive ? look.highlightColor : look.captionColor;
      ctx.save();
      const sc = (isActive && pop ? 1.12 : 1) * popIn;
      ctx.translate(x + ww / 2, y);
      ctx.scale(sc, sc);
      if (style !== 'box') {
        ctx.lineWidth = fs * (pop ? 0.26 : 0.2);
        ctx.strokeStyle = '#11131c';
        ctx.strokeText(w, -ww / 2, 0);
      }
      ctx.fillStyle = color;
      ctx.fillText(w, -ww / 2, 0);
      ctx.restore();
      x += ww + space;
      k++;
    });
  });
  ctx.restore();
}

const buffers: Record<string, HTMLCanvasElement> = {};
function buffer(name: string, W: number, H: number) {
  let c = buffers[name];
  if (!c) c = buffers[name] = document.createElement('canvas');
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  return c;
}

/** Vẽ khung hình tại thời điểm t của toàn video. */
export function renderFrame(
  ctx: CanvasRenderingContext2D, W: number, H: number, tl: TimelineItem[], t: number, assets: Assets, opts: { captions: boolean; look?: Look },
) {
  const look = opts.look || DEFAULT_LOOK;
  ctx.clearRect(0, 0, W, H);
  if (!tl.length) {
    ctx.fillStyle = '#1b1f2e'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8b93a7'; ctx.font = `600 ${W * 0.03}px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('Chưa có cảnh nào – hãy tạo storyboard', W / 2, H / 2);
    return;
  }
  const total = totalDuration(tl);
  t = clamp(t, 0, total - 0.001);
  let i = tl.findIndex((it) => t < it.end);
  if (i < 0) i = tl.length - 1;
  const cur = tl[i];
  const lt = t - cur.start;
  const tr = cur.scene.transition;
  if (i > 0 && lt < TRANS && tr !== 'none') {
    const prev = tl[i - 1];
    const a = buffer('a', W, H), b = buffer('b', W, H);
    const actx = a.getContext('2d')!, bctx = b.getContext('2d')!;
    actx.clearRect(0, 0, W, H); bctx.clearRect(0, 0, W, H);
    drawScene(actx, W, H, prev.scene, t - prev.start, prev.speech, assets, prev.index, look);
    drawScene(bctx, W, H, cur.scene, lt, cur.speech, assets, cur.index, look);
    const p = easeInOut(lt / TRANS);
    if (tr === 'slide') {
      ctx.drawImage(a, -W * p, 0, W, H);
      ctx.drawImage(b, W * (1 - p), 0, W, H);
    } else if (tr === 'zoom') {
      ctx.drawImage(a, 0, 0, W, H);
      const s = 1.25 - 0.25 * p;
      ctx.globalAlpha = p;
      ctx.drawImage(b, (W - W * s) / 2, (H - H * s) / 2, W * s, H * s);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(a, 0, 0, W, H);
      ctx.globalAlpha = p;
      ctx.drawImage(b, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  } else {
    drawScene(ctx, W, H, cur.scene, lt, cur.speech, assets, cur.index, look);
  }
  if (opts.captions) drawCaption(ctx, W, H, cur, lt, look);
}

export function toSRT(tl: TimelineItem[]) {
  const f = (s: number) => {
    const ms = Math.round(s * 1000);
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000);
    const pad = (n: number, w = 2) => String(n).padStart(w, '0');
    return `${pad(h)}:${pad(m)}:${pad(sec)},${pad(ms % 1000, 3)}`;
  };
  return tl.map((it, i) => `${i + 1}\n${f(it.start)} --> ${f(it.start + it.speech)}\n${it.scene.narration}\n`).join('\n');
}
