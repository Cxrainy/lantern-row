// THE LANTERN THIEF renderer — Canvas 2D painter (1000x625 panel + title backdrop). Deterministic, seeded by id.

export const PANEL_W = 1000;
export const PANEL_H = 625;
const TAU = Math.PI * 2;
const SERIF = '"Songti SC","STSong","SimSun","Noto Serif SC",serif';

// utilities

/** Stable 32-bit hash of a string id (FNV-1a). */
function hashStr(s) {
  let h = 0x811c9dc5;
  const str = String(s);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic pseudo-random in [0,1) from an id + slot number. */
function seeded(id, slot) {
  let h = hashStr(id + ':' + slot);
  h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
  return (h >>> 0) / 4294967296;
}

function parseHex(color) {
  if (typeof color !== 'string') return null;
  let m = /^#([0-9a-f]{3})$/i.exec(color);
  if (m) {
    const v = m[1];
    return [parseInt(v[0] + v[0], 16), parseInt(v[1] + v[1], 16), parseInt(v[2] + v[2], 16)];
  }
  m = /^#([0-9a-f]{6})$/i.exec(color);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(color);
  if (m) return [+m[1], +m[2], +m[3]];
  return null;
}

const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** Mix a color toward white (amt>0) or black (amt<0); amt in [-1,1]. */
function shade(color, amt) {
  const rgb = parseHex(color);
  if (!rgb) return color;
  const target = amt >= 0 ? 255 : 0;
  const k = Math.abs(amt);
  return `rgb(${clamp255(rgb[0] + (target - rgb[0]) * k)},` +
    `${clamp255(rgb[1] + (target - rgb[1]) * k)},` +
    `${clamp255(rgb[2] + (target - rgb[2]) * k)})`;
}

/** Same color with an alpha channel (hex/rgb inputs; others pass through). */
function alpha(color, a) {
  const rgb = parseHex(color);
  if (!rgb) return color;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
}

/** Blend two colors, t in [0,1]. */
function mix(a, b, t) {
  const ra = parseHex(a), rb = parseHex(b);
  if (!ra || !rb) return a;
  return `rgb(${clamp255(ra[0] + (rb[0] - ra[0]) * t)},` +
    `${clamp255(ra[1] + (rb[1] - ra[1]) * t)},` +
    `${clamp255(ra[2] + (rb[2] - ra[2]) * t)})`;
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function ell(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
}

function circ(ctx, cx, cy, r) { ell(ctx, cx, cy, r, r); }

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Vertical linear gradient fill helper; returns the gradient. */
function gradV(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

/** Soft radial halo — the workhorse of every light source. */
function glow(ctx, cx, cy, r, color, strength) {
  if (r <= 0) return;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, alpha(color, strength));
  g.addColorStop(0.45, alpha(color, strength * 0.38));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  circ(ctx, cx, cy, r);
  ctx.fill();
}

/** Soft contact shadow under a grounded element. */
function shadow(ctx, e, squash = 0.16) {
  const cx = e.x + e.w / 2, cy = e.y + e.h;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, e.w * 0.55);
  g.addColorStop(0, 'rgba(4,6,20,0.42)');
  g.addColorStop(1, 'rgba(4,6,20,0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, squash);
  ctx.translate(-cx, -cy);
  ctx.fillStyle = g;
  circ(ctx, cx, cy, e.w * 0.55);
  ctx.fill();
  ctx.restore();
}

/** Warm rim light along a top edge: a thin bright stroke. */
function rim(ctx, x1, y1, x2, y2, color = 'rgba(255,205,130,0.55)', width = 2.5) {
  line(ctx, x1, y1, x2, y2, color, width);
}

function glyphText(ctx, glyph, cx, cy, size, color) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, cx, cy);
}

// sky set

function paintSky(ctx, scene, t) {
  const sky = (scene && scene.sky) || ['#141b3d', '#2c2a55'];
  ctx.fillStyle = gradV(ctx, 0, PANEL_H, [
    [0, sky[0]], [0.55, mix(sky[0], sky[1], 0.65)], [1, sky[1]],
  ]);
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);

  // Faint seeded starfield, identical on both panels.
  for (let i = 0; i < 90; i++) {
    const x = seeded('sky', i * 3) * PANEL_W;
    const y = seeded('sky', i * 3 + 1) * 430;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.39));
    const r = 0.8 + seeded('sky', i * 3 + 2) * 1.7;
    ctx.fillStyle = `rgba(255,244,214,${(0.16 + 0.4 * tw).toFixed(3)})`;
    circ(ctx, x, y, r);
    ctx.fill();
  }

  // Distant hill silhouette for depth, kept very quiet.
  ctx.fillStyle = 'rgba(16,20,48,0.5)';
  ctx.beginPath();
  ctx.moveTo(0, 478);
  ctx.bezierCurveTo(180, 408, 330, 452, 520, 438);
  ctx.bezierCurveTo(700, 424, 850, 462, 1000, 430);
  ctx.lineTo(1000, 625);
  ctx.lineTo(0, 625);
  ctx.closePath();
  ctx.fill();
}

function paintGround(ctx, scene) {
  const ground = (scene && scene.ground) || '#262a4e';
  ctx.fillStyle = gradV(ctx, 468, PANEL_H, [
    [0, shade(ground, 0.10)], [0.25, ground], [1, shade(ground, -0.38)],
  ]);
  ctx.fillRect(0, 468, PANEL_W, PANEL_H - 468);
  // Warm bounce light where the fair meets the street.
  ctx.fillStyle = gradV(ctx, 468, 545, [
    [0, 'rgba(255,176,92,0.20)'], [1, 'rgba(255,176,92,0)'],
  ]);
  ctx.fillRect(0, 468, PANEL_W, 77);
  rim(ctx, 0, 469, PANEL_W, 469, 'rgba(255,196,120,0.28)', 2);
  // Cobble hints: seeded flattened ellipses, identical on both panels.
  ctx.strokeStyle = 'rgba(190,200,255,0.10)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 4; row++) {
    const y = 500 + row * 34;
    for (let i = 0; i < 14; i++) {
      const x = ((i + (row % 2) * 0.5) / 14) * PANEL_W + seeded('cob', row * 20 + i) * 18;
      ell(ctx, x, y, 26 + seeded('cob', row * 20 + i + 7) * 14, 7);
      ctx.stroke();
    }
  }
}

function paintVignette(ctx) {
  const g = ctx.createRadialGradient(500, 300, 330, 500, 312, 760);
  g.addColorStop(0, 'rgba(5,8,28,0)');
  g.addColorStop(1, 'rgba(5,8,28,0.40)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);
}

// element kinds
// Every painter receives a normalized element e {id,kind,x,y,w,h,c,c2,glyph}
// with x,y the top-left corner, plus the ambient time t in seconds.

function paintMoon(ctx, e) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = Math.min(e.w, e.h) / 2;
  glow(ctx, cx, cy, r * 3.1, '#ffe9b8', 0.5);
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, shade(e.c, 0.45));
  g.addColorStop(0.75, e.c);
  g.addColorStop(1, shade(e.c, -0.16));
  ctx.fillStyle = g;
  circ(ctx, cx, cy, r);
  ctx.fill();
  // Craters, seeded so both panels agree.
  ctx.fillStyle = alpha(shade(e.c, -0.22), 0.5);
  for (let i = 0; i < 5; i++) {
    const a = seeded(e.id, i) * TAU;
    const d = seeded(e.id, i + 9) * r * 0.55;
    circ(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d,
      r * (0.10 + seeded(e.id, i + 20) * 0.13));
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,240,200,0.65)';
  ctx.lineWidth = 2;
  circ(ctx, cx, cy, r - 1);
  ctx.stroke();
}

function paintStar(ctx, e, t) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  const tw = 0.82 + 0.28 * Math.sin(t * 2.4 + (hashStr(e.id) % 628) / 100);
  const R = (Math.min(e.w, e.h) / 2) * tw, r = R * 0.30;
  glow(ctx, cx, cy, R * 2.2, e.c, 0.45);
  ctx.fillStyle = e.c;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = (i / 8) * TAU - Math.PI / 2;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  circ(ctx, cx, cy, Math.max(1.6, R * 0.16));
  ctx.fill();
}

function paintCloud(ctx, e) {
  const { x, y, w, h } = e;
  const base = y + h * 0.78;
  ctx.fillStyle = alpha(e.c, 0.92);
  const puffs = [[0.24, 0.62, 0.24], [0.46, 0.42, 0.32], [0.70, 0.55, 0.27], [0.86, 0.70, 0.18]];
  for (const [fx, fy, fr] of puffs) {
    ell(ctx, x + w * fx, y + h * fy, w * fr, h * fr * 0.92);
    ctx.fill();
  }
  rr(ctx, x + w * 0.06, base - h * 0.16, w * 0.88, h * 0.22, h * 0.11);
  ctx.fill();
  // Moonlit top edge + shaded belly.
  ctx.strokeStyle = 'rgba(255,238,200,0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.46, y + h * 0.42, w * 0.32, h * 0.30, 0, Math.PI * 1.08, Math.PI * 1.78);
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,24,60,0.20)';
  ell(ctx, x + w * 0.5, base + h * 0.02, w * 0.4, h * 0.10);
  ctx.fill();
}

/** Curved-eave roof slab spanning (x,y,w) with depth h. Shared by several kinds. */
function roofSlab(ctx, x, y, w, h, c, c2) {
  const lift = h * 0.42; // eave upturn
  ctx.fillStyle = gradV(ctx, y, y + h, [[0, shade(c, 0.14)], [1, shade(c, -0.30)]]);
  ctx.beginPath();
  ctx.moveTo(x, y + h - lift);
  ctx.quadraticCurveTo(x + w * 0.04, y + h * 0.55, x + w * 0.14, y + h * 0.30);
  ctx.lineTo(x + w * 0.86, y + h * 0.30);
  ctx.quadraticCurveTo(x + w * 0.96, y + h * 0.55, x + w, y + h - lift);
  ctx.quadraticCurveTo(x + w * 0.5, y + h * 1.04, x, y + h - lift);
  ctx.closePath();
  ctx.fill();
  // Tile ribs following the slope.
  ctx.strokeStyle = 'rgba(10,12,34,0.28)';
  ctx.lineWidth = Math.max(1.4, w * 0.008);
  const ribs = Math.max(5, Math.round(w / 26));
  for (let i = 1; i < ribs; i++) {
    const fx = i / ribs;
    ctx.beginPath();
    ctx.moveTo(x + w * (0.14 + fx * 0.72), y + h * 0.32);
    ctx.quadraticCurveTo(x + w * fx, y + h * 0.72, x + w * fx, y + h * 0.94);
    ctx.stroke();
  }
  // Ridge beam + upturned end ornaments.
  ctx.fillStyle = shade(c2 || c, -0.05);
  rr(ctx, x + w * 0.10, y + h * 0.10, w * 0.80, h * 0.24, h * 0.10);
  ctx.fill();
  rim(ctx, x + w * 0.12, y + h * 0.13, x + w * 0.88, y + h * 0.13,
    'rgba(255,205,130,0.5)', Math.max(1.6, h * 0.045));
  for (const s of [0, 1]) {
    const ex = x + w * (s ? 0.90 : 0.10);
    ctx.fillStyle = shade(c2 || c, 0.08);
    ctx.beginPath();
    ctx.moveTo(ex, y + h * 0.22);
    ctx.quadraticCurveTo(ex + (s ? 1 : -1) * w * 0.045, y - h * 0.10,
      ex + (s ? 1 : -1) * w * 0.075, y + h * 0.02);
    ctx.quadraticCurveTo(ex + (s ? 1 : -1) * w * 0.02, y + h * 0.16, ex, y + h * 0.30);
    ctx.closePath();
    ctx.fill();
  }
}

function paintRoof(ctx, e) {
  roofSlab(ctx, e.x, e.y, e.w, e.h, e.c, e.c2);
}

function paintWall(ctx, e) {
  const { x, y, w, h } = e;
  ctx.fillStyle = gradV(ctx, y, y + h, [[0, shade(e.c, 0.10)], [1, shade(e.c, -0.26)]]);
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  // Timber frame.
  const beam = shade(e.c2 || '#5a3d2a', -0.1);
  ctx.fillStyle = beam;
  const bw = Math.max(5, w * 0.045);
  ctx.fillRect(x, y, w, bw);
  ctx.fillRect(x, y + h - bw * 1.4, w, bw * 1.4);
  ctx.fillRect(x, y, bw, h);
  ctx.fillRect(x + w - bw, y, bw, h);
  const posts = Math.max(1, Math.round(w / 110));
  for (let i = 1; i < posts; i++) ctx.fillRect(x + (w / posts) * i - bw / 2, y, bw, h);
  // Stone footing.
  ctx.fillStyle = 'rgba(120,128,170,0.5)';
  for (let i = 0; i < Math.max(3, w / 34); i++) {
    ell(ctx, x + 16 + i * 34, y + h - bw * 0.7, 15, bw * 0.55);
    ctx.fill();
  }
  rim(ctx, x + 2, y + 2, x + w - 2, y + 2, 'rgba(255,205,130,0.35)', 2);
}

function paintStall(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e);
  // Warm interior.
  const glowG = gradV(ctx, y, y + h, [
    [0, mix(e.c, '#ffb45e', 0.55)], [1, mix(e.c, '#7a3b1e', 0.45)],
  ]);
  ctx.fillStyle = glowG;
  rr(ctx, x + w * 0.05, y + h * 0.10, w * 0.90, h * 0.72, 6);
  ctx.fill();
  glow(ctx, x + w / 2, y + h * 0.42, w * 0.62, '#ffb45e', 0.30);
  // Shelf goods: little jars and bundles silhouetted against the light.
  for (let s = 0; s < 2; s++) {
    const sy = y + h * (0.38 + s * 0.24);
    ctx.fillStyle = 'rgba(70,36,20,0.85)';
    ctx.fillRect(x + w * 0.10, sy, w * 0.80, Math.max(3, h * 0.025));
    const n = 4 + Math.floor(seeded(e.id, s) * 3);
    for (let i = 0; i < n; i++) {
      const gx = x + w * (0.15 + (i / n) * 0.72);
      const gw = w * 0.085, gh = h * (0.10 + seeded(e.id, s * 10 + i) * 0.06);
      ctx.fillStyle = [e.c2 || '#c8553d', '#e9b44c', '#7fb069', '#e8e3d3'][Math.floor(seeded(e.id, s * 10 + i + 40) * 4)];
      rr(ctx, gx, sy - gh, gw, gh, gw * 0.35);
      ctx.fill();
    }
  }
  // Posts + counter front with planks.
  const wood = e.c2 || '#6b4226';
  ctx.fillStyle = shade(wood, -0.12);
  ctx.fillRect(x, y, w * 0.055, h);
  ctx.fillRect(x + w * 0.945, y, w * 0.055, h);
  ctx.fillStyle = gradV(ctx, y + h * 0.74, y + h, [[0, shade(wood, 0.16)], [1, shade(wood, -0.28)]]);
  rr(ctx, x - w * 0.02, y + h * 0.74, w * 1.04, h * 0.26, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,16,8,0.4)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    line(ctx, x + (w / 5) * i, y + h * 0.77, x + (w / 5) * i, y + h * 0.97,
      'rgba(30,16,8,0.35)', 2);
  }
  rim(ctx, x, y + h * 0.75, x + w, y + h * 0.75, 'rgba(255,205,130,0.6)', 3);
  // Counter-top treats.
  for (let i = 0; i < 3; i++) {
    const gx = x + w * (0.22 + i * 0.26);
    ctx.fillStyle = ['#e4572e', '#f2c14e', '#9bc53d'][i % 3];
    circ(ctx, gx, y + h * 0.72, w * 0.045);
    ctx.fill();
    circ(ctx, gx + w * 0.07, y + h * 0.73, w * 0.038);
    ctx.fill();
  }
}

function paintAwning(ctx, e) {
  const { x, y, w, h } = e;
  const c2 = e.c2 || '#f3e5cf';
  // Striped canopy, clipped to a trapezoid that flares toward the viewer.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.07, y);
  ctx.lineTo(x + w * 0.93, y);
  ctx.lineTo(x + w, y + h * 0.72);
  ctx.lineTo(x, y + h * 0.72);
  ctx.closePath();
  ctx.clip();
  const stripes = 7;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? e.c : c2;
    const sx = x + (w / stripes) * i;
    ctx.fillRect(sx - 2, y - 2, w / stripes + 4, h);
    ctx.fillStyle = 'rgba(20,16,50,0.14)';
    ctx.fillRect(sx + w / stripes - 3, y - 2, 3, h);
  }
  ctx.fillStyle = gradV(ctx, y, y + h, [[0, 'rgba(255,230,180,0.25)'], [1, 'rgba(10,10,40,0.28)']]);
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  // Scalloped valance.
  const scallops = 7;
  for (let i = 0; i < scallops; i++) {
    const cx = x + (w / scallops) * (i + 0.5);
    ctx.fillStyle = i % 2 === 0 ? shade(e.c, -0.06) : shade(c2, -0.06);
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.72, w / scallops / 2, h * 0.26, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2c14e';
    circ(ctx, cx, y + h * 0.94, Math.max(2, h * 0.045));
    ctx.fill();
  }
  rim(ctx, x + w * 0.08, y + 2, x + w * 0.92, y + 2, 'rgba(255,225,170,0.7)', 3);
}

function paintLantern(ctx, e, t) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  const bodyY = y + h * 0.14, bodyH = h * 0.62, bodyW = w * 0.92;
  const cy = bodyY + bodyH / 2;
  glow(ctx, cx, cy, Math.max(w, h) * 1.25, mix(e.c, '#ffb45e', 0.4), 0.55);
  // Hanging string.
  line(ctx, cx, y, cx, bodyY, 'rgba(240,220,180,0.8)', Math.max(1.6, w * 0.03));
  // Ribbed oval body with a hot center.
  const g = ctx.createRadialGradient(cx, cy, bodyW * 0.05, cx, cy, bodyW * 0.62);
  g.addColorStop(0, mix(e.c, '#fff3c4', 0.75));
  g.addColorStop(0.55, mix(e.c, '#ffd98a', 0.35));
  g.addColorStop(1, shade(e.c, -0.22));
  ctx.fillStyle = g;
  ell(ctx, cx, cy, bodyW / 2, bodyH / 2);
  ctx.fill();
  ctx.strokeStyle = alpha(shade(e.c, -0.45), 0.55);
  ctx.lineWidth = Math.max(1.2, w * 0.022);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(2, (bodyW / 2) * Math.abs(Math.cos(i * 0.52))), bodyH / 2, 0, 0, TAU);
    ctx.stroke();
  }
  for (const fy of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + fy * bodyH * 0.5, bodyW / 2 * Math.sqrt(1 - fy * fy * 0.8),
      bodyH * 0.10, 0, 0, TAU);
    ctx.stroke();
  }
  // Caps.
  ctx.fillStyle = e.c2 || '#8c2f2f';
  rr(ctx, cx - bodyW * 0.20, bodyY - h * 0.035, bodyW * 0.40, h * 0.07, 3);
  ctx.fill();
  rr(ctx, cx - bodyW * 0.20, bodyY + bodyH - h * 0.035, bodyW * 0.40, h * 0.07, 3);
  ctx.fill();
  // Glyph (or a lucky dot) at the heart.
  if (e.glyph) {
    glyphText(ctx, e.glyph, cx, cy + 1, Math.min(bodyW, bodyH) * 0.52,
      shade(e.c2 || '#8c2f2f', -0.1));
  } else {
    ctx.fillStyle = alpha(shade(e.c2 || '#8c2f2f', -0.05), 0.85);
    circ(ctx, cx, cy, Math.min(bodyW, bodyH) * 0.13);
    ctx.fill();
  }
  // Tassel.
  const ty = bodyY + bodyH + h * 0.03;
  ctx.strokeStyle = e.c2 || '#c0392b';
  ctx.lineWidth = Math.max(1.4, w * 0.028);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * w * 0.035, ty);
    ctx.quadraticCurveTo(cx + i * w * 0.055, ty + h * 0.12, cx + i * w * 0.045, y + h);
    ctx.stroke();
  }
  ctx.fillStyle = '#f2c14e';
  circ(ctx, cx, ty + h * 0.015, Math.max(2.2, w * 0.05));
  ctx.fill();
}

function paintSign(ctx, e) {
  const { x, y, w, h } = e;
  const boardY = y + h * 0.16, boardH = h * 0.84;
  line(ctx, x + w * 0.16, y, x + w * 0.20, boardY, 'rgba(240,220,180,0.75)', 2.2);
  line(ctx, x + w * 0.84, y, x + w * 0.80, boardY, 'rgba(240,220,180,0.75)', 2.2);
  shadow(ctx, { x, y: boardY, w, h: boardH }, 0.10);
  ctx.fillStyle = gradV(ctx, boardY, boardY + boardH, [
    [0, shade(e.c, 0.16)], [0.5, e.c], [1, shade(e.c, -0.24)],
  ]);
  rr(ctx, x, boardY, w, boardH, Math.min(10, w * 0.08));
  ctx.fill();
  ctx.strokeStyle = alpha(e.c2 || '#f2c14e', 0.9);
  ctx.lineWidth = Math.max(2, w * 0.03);
  rr(ctx, x + w * 0.07, boardY + boardH * 0.08, w * 0.86, boardH * 0.84, 7);
  ctx.stroke();
  // Wood grain.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 3; i++) {
    const gy = boardY + (boardH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.10, gy);
    ctx.quadraticCurveTo(x + w * 0.5, gy + (seeded(e.id, i) - 0.5) * 6, x + w * 0.90, gy);
    ctx.stroke();
  }
  if (e.glyph) {
    const chars = [...e.glyph];
    if (w >= h * 0.9 || chars.length === 1) {
      glyphText(ctx, e.glyph, x + w / 2, boardY + boardH / 2 + 1,
        Math.min(boardH * 0.72, (w * 0.9) / chars.length), e.c2 || '#ffe9b8');
    } else {
      chars.forEach((ch, i) => {
        glyphText(ctx, ch, x + w / 2,
          boardY + boardH * ((i + 0.5) / chars.length),
          Math.min(w * 0.72, (boardH * 0.92) / chars.length), e.c2 || '#ffe9b8');
      });
    }
  }
  ctx.fillStyle = '#f2c14e';
  for (const [fx, fy] of [[0.10, 0.12], [0.90, 0.12], [0.10, 0.88], [0.90, 0.88]]) {
    circ(ctx, x + w * fx, boardY + boardH * fy, Math.max(2, w * 0.028));
    ctx.fill();
  }
}

function paintCrate(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e);
  // Fruit heaped on top.
  const fruit = e.c2 || '#e4572e';
  for (let i = 0; i < 5; i++) {
    const fx = x + w * (0.16 + i * 0.17);
    ctx.fillStyle = i % 2 ? shade(fruit, 0.14) : fruit;
    circ(ctx, fx, y + h * 0.10 - (i % 2) * h * 0.05, w * 0.095);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    circ(ctx, fx - w * 0.03, y + h * 0.06 - (i % 2) * h * 0.05, w * 0.028);
    ctx.fill();
  }
  ctx.fillStyle = gradV(ctx, y + h * 0.16, y + h, [[0, shade(e.c, 0.14)], [1, shade(e.c, -0.28)]]);
  rr(ctx, x, y + h * 0.16, w, h * 0.84, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,22,10,0.45)';
  ctx.lineWidth = Math.max(2, w * 0.03);
  for (let i = 1; i < 3; i++) {
    line(ctx, x + 3, y + h * (0.16 + i * 0.28), x + w - 3, y + h * (0.16 + i * 0.28),
      'rgba(40,22,10,0.4)', Math.max(2, w * 0.028));
  }
  line(ctx, x + w * 0.06, y + h * 0.22, x + w * 0.94, y + h * 0.94,
    'rgba(40,22,10,0.35)', Math.max(2.5, w * 0.04));
  line(ctx, x + w * 0.94, y + h * 0.22, x + w * 0.06, y + h * 0.94,
    'rgba(40,22,10,0.35)', Math.max(2.5, w * 0.04));
  ctx.fillStyle = shade(e.c, -0.18);
  ctx.fillRect(x - w * 0.02, y + h * 0.13, w * 1.04, h * 0.09);
  rim(ctx, x, y + h * 0.14, x + w, y + h * 0.14, 'rgba(255,205,130,0.55)', 2.5);
}

function paintJar(ctx, e) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  shadow(ctx, e);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(e.c, -0.30));
  g.addColorStop(0.35, shade(e.c, 0.22));
  g.addColorStop(0.62, e.c);
  g.addColorStop(1, shade(e.c, -0.38));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.20, y + h * 0.10);
  ctx.bezierCurveTo(cx - w * 0.52, y + h * 0.30, cx - w * 0.50, y + h * 0.72, cx - w * 0.30, y + h * 0.97);
  ctx.lineTo(cx + w * 0.30, y + h * 0.97);
  ctx.bezierCurveTo(cx + w * 0.50, y + h * 0.72, cx + w * 0.52, y + h * 0.30, cx + w * 0.20, y + h * 0.10);
  ctx.closePath();
  ctx.fill();
  // Neck + rim + lid knob.
  ctx.fillStyle = shade(e.c, -0.12);
  rr(ctx, cx - w * 0.24, y + h * 0.02, w * 0.48, h * 0.11, 4);
  ctx.fill();
  ctx.fillStyle = e.c2 || '#8c2f2f';
  ell(ctx, cx, y + h * 0.03, w * 0.27, h * 0.045);
  ctx.fill();
  circ(ctx, cx, y - h * 0.005, w * 0.07);
  ctx.fill();
  // Painted band + motif.
  ctx.strokeStyle = alpha(e.c2 || '#f2c14e', 0.9);
  ctx.lineWidth = Math.max(2, h * 0.03);
  ctx.beginPath();
  ctx.ellipse(cx, y + h * 0.46, w * 0.46, h * 0.075, 0, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  if (e.glyph) glyphText(ctx, e.glyph, cx, y + h * 0.66, Math.min(w, h) * 0.34, e.c2 || '#ffe9b8');
  else {
    ctx.fillStyle = alpha(e.c2 || '#f2c14e', 0.9);
    circ(ctx, cx, y + h * 0.66, Math.min(w, h) * 0.09);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ell(ctx, cx - w * 0.26, y + h * 0.48, w * 0.07, h * 0.24);
  ctx.fill();
}

function paintTable(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e);
  const wood = e.c;
  // Legs + stretcher.
  ctx.fillStyle = shade(wood, -0.30);
  ctx.fillRect(x + w * 0.08, y + h * 0.30, w * 0.07, h * 0.70);
  ctx.fillRect(x + w * 0.85, y + h * 0.30, w * 0.07, h * 0.70);
  ctx.fillRect(x + w * 0.08, y + h * 0.78, w * 0.84, h * 0.07);
  // Cloth drape.
  ctx.fillStyle = gradV(ctx, y + h * 0.16, y + h * 0.62, [
    [0, shade(e.c2 || '#b03a48', 0.14)], [1, shade(e.c2 || '#b03a48', -0.22)],
  ]);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.04, y + h * 0.18);
  ctx.lineTo(x + w * 0.96, y + h * 0.18);
  ctx.lineTo(x + w * 0.92, y + h * 0.58);
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(x + w * (0.80 - i * 0.22), y + h * 0.68,
      x + w * (0.70 - i * 0.22), y + h * 0.58);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.7)';
  ctx.lineWidth = 2;
  line(ctx, x + w * 0.06, y + h * 0.30, x + w * 0.94, y + h * 0.30,
    'rgba(255,217,138,0.55)', 2);
  // Tabletop + bowls of treats.
  ctx.fillStyle = gradV(ctx, y, y + h * 0.2, [[0, shade(wood, 0.22)], [1, shade(wood, -0.1)]]);
  rr(ctx, x, y + h * 0.10, w, h * 0.11, 4);
  ctx.fill();
  rim(ctx, x + 2, y + h * 0.11, x + w - 2, y + h * 0.11, 'rgba(255,205,130,0.6)', 2.5);
  for (let i = 0; i < 3; i++) {
    const bx = x + w * (0.24 + i * 0.26);
    ctx.fillStyle = ['#e8e3d3', '#7fb3d5', '#e8e3d3'][i];
    ctx.beginPath();
    ctx.ellipse(bx, y + h * 0.10, w * 0.10, h * 0.075, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ['#e4572e', '#f2c14e', '#9bc53d'][i];
    circ(ctx, bx - w * 0.04, y + h * 0.055, w * 0.045);
    ctx.fill();
    circ(ctx, bx + w * 0.04, y + h * 0.05, w * 0.04);
    ctx.fill();
  }
}

function paintCat(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e, 0.13);
  const fur = e.c, cx = x + w * 0.52;
  // Tail curling around the base.
  ctx.strokeStyle = shade(fur, -0.08);
  ctx.lineWidth = Math.max(4, w * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.78, y + h * 0.86);
  ctx.bezierCurveTo(x + w * 1.02, y + h * 0.80, x + w * 0.98, y + h * 0.48, x + w * 0.84, y + h * 0.40);
  ctx.stroke();
  ctx.strokeStyle = alpha(e.c2 || '#f2c14e', 0.9);
  ctx.lineWidth = Math.max(3, w * 0.07);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.86, y + h * 0.47);
  ctx.quadraticCurveTo(x + w * 0.92, y + h * 0.42, x + w * 0.84, y + h * 0.40);
  ctx.stroke();
  // Sitting body: haunch + chest.
  ctx.fillStyle = gradV(ctx, y, y + h, [[0, shade(fur, 0.16)], [1, shade(fur, -0.22)]]);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.34, y + h * 0.98);
  ctx.bezierCurveTo(x + w * 0.08, y + h * 0.78, x + w * 0.22, y + h * 0.44, cx - w * 0.16, y + h * 0.34);
  ctx.lineTo(cx + w * 0.18, y + h * 0.34);
  ctx.bezierCurveTo(x + w * 0.84, y + h * 0.52, x + w * 0.90, y + h * 0.80, cx + w * 0.34, y + h * 0.98);
  ctx.closePath();
  ctx.fill();
  // Front paws.
  ctx.fillStyle = shade(fur, -0.05);
  ell(ctx, cx - w * 0.13, y + h * 0.97, w * 0.11, h * 0.045);
  ctx.fill();
  ell(ctx, cx + w * 0.13, y + h * 0.97, w * 0.11, h * 0.045);
  ctx.fill();
  // Head + ears.
  const hy = y + h * 0.24, hr = w * 0.30;
  ctx.fillStyle = shade(fur, 0.10);
  for (const s of [-1, 1]) {
    poly(ctx, [
      [cx + s * hr * 0.78, hy - hr * 0.55],
      [cx + s * hr * 1.02, hy - hr * 1.45],
      [cx + s * hr * 0.18, hy - hr * 0.92],
    ]);
    ctx.fill();
    ctx.fillStyle = alpha(e.c2 || '#e88ca0', 0.85);
    poly(ctx, [
      [cx + s * hr * 0.68, hy - hr * 0.68],
      [cx + s * hr * 0.86, hy - hr * 1.22],
      [cx + s * hr * 0.34, hy - hr * 0.88],
    ]);
    ctx.fill();
    ctx.fillStyle = shade(fur, 0.10);
  }
  circ(ctx, cx, hy, hr);
  ctx.fill();
  // Face: closed happy eyes, nose, whiskers.
  ctx.strokeStyle = 'rgba(24,18,30,0.85)';
  ctx.lineWidth = Math.max(1.8, w * 0.03);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * hr * 0.42, hy - hr * 0.05, hr * 0.20, hr * 0.14, 0, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      line(ctx, cx + s * hr * 0.55, hy + hr * (0.28 + i * 0.16),
        cx + s * hr * 1.25, hy + hr * (0.16 + i * 0.22),
        'rgba(255,246,230,0.75)', Math.max(1.2, w * 0.018));
    }
  }
  ctx.fillStyle = e.c2 || '#e88ca0';
  poly(ctx, [[cx - hr * 0.12, hy + hr * 0.30], [cx + hr * 0.12, hy + hr * 0.30], [cx, hy + hr * 0.46]]);
  ctx.fill();
  // Collar + bell.
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = Math.max(3, w * 0.06);
  ctx.beginPath();
  ctx.ellipse(cx, hy + hr * 0.82, hr * 0.72, hr * 0.42, 0, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  glow(ctx, cx, hy + hr * 1.22, w * 0.22, '#f2c14e', 0.5);
  ctx.fillStyle = '#f2c14e';
  circ(ctx, cx, hy + hr * 1.22, Math.max(3, w * 0.07));
  ctx.fill();
}

function paintBird(ctx, e, t) {
  const { x, y, w, h } = e;
  const bob = Math.sin(t * 2.1 + (hashStr(e.id) % 100) / 16) * 1.6;
  const cx = x + w * 0.48, cy = y + h * 0.52 + bob;
  // Tail feathers.
  ctx.strokeStyle = shade(e.c, -0.18);
  ctx.lineWidth = Math.max(2.5, h * 0.07);
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.30, cy + h * 0.08);
    ctx.quadraticCurveTo(cx - w * 0.52, cy + h * (0.16 + i * 0.10),
      cx - w * 0.62, cy + h * (0.30 + i * 0.16));
    ctx.stroke();
  }
  // Body + belly.
  ctx.fillStyle = gradV(ctx, cy - h * 0.3, cy + h * 0.35, [
    [0, shade(e.c, 0.18)], [1, shade(e.c, -0.2)],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.36, h * 0.30, -0.18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = alpha(e.c2 || '#f3e5cf', 0.95);
  ctx.beginPath();
  ctx.ellipse(cx + w * 0.08, cy + h * 0.13, w * 0.24, h * 0.18, -0.18, 0, TAU);
  ctx.fill();
  // Wing with feather arcs.
  ctx.fillStyle = shade(e.c, -0.12);
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.04, cy - h * 0.02, w * 0.26, h * 0.19, -0.35, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.45)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.04, cy - h * 0.02, w * (0.20 - i * 0.05), h * (0.14 - i * 0.035),
      -0.35, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }
  // Head, crest, beak, eye.
  const hx = cx + w * 0.34, hy = cy - h * 0.26;
  ctx.strokeStyle = e.c2 || '#e4572e';
  ctx.lineWidth = Math.max(2, h * 0.05);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(hx - w * 0.03, hy - h * 0.14);
    ctx.quadraticCurveTo(hx - w * (0.10 + i * 0.05), hy - h * (0.34 + i * 0.04),
      hx - w * (0.20 + i * 0.07), hy - h * (0.30 + i * 0.02));
    ctx.stroke();
  }
  ctx.fillStyle = shade(e.c, 0.12);
  circ(ctx, hx, hy, h * 0.21);
  ctx.fill();
  ctx.fillStyle = '#f2a541';
  poly(ctx, [[hx + h * 0.16, hy - h * 0.05], [hx + h * 0.42, hy + h * 0.03],
    [hx + h * 0.15, hy + h * 0.11]]);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  circ(ctx, hx + h * 0.07, hy - h * 0.05, h * 0.075);
  ctx.fill();
  ctx.fillStyle = '#1c1c2e';
  circ(ctx, hx + h * 0.09, hy - h * 0.05, h * 0.042);
  ctx.fill();
  ctx.fillStyle = alpha(e.c2 || '#e4572e', 0.55);
  circ(ctx, hx - h * 0.02, hy + h * 0.09, h * 0.07);
  ctx.fill();
}

function paintBoat(ctx, e, t) {
  const { x, y, w, h } = e;
  const bob = Math.sin(t * 1.1 + (hashStr(e.id) % 100) / 16) * 1.8;
  const by = y + bob;
  // Waterline shimmer.
  ctx.strokeStyle = 'rgba(170,210,255,0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = y + h * (0.90 + i * 0.045);
    ctx.beginPath();
    ctx.moveTo(x + w * (0.06 + i * 0.08), wy);
    ctx.quadraticCurveTo(x + w * 0.5, wy + 4, x + w * (0.94 - i * 0.08), wy);
    ctx.stroke();
  }
  // Hull with upturned bow/stern.
  ctx.fillStyle = gradV(ctx, by + h * 0.55, by + h * 0.95, [
    [0, shade(e.c, 0.16)], [1, shade(e.c, -0.34)],
  ]);
  ctx.beginPath();
  ctx.moveTo(x, by + h * 0.52);
  ctx.quadraticCurveTo(x + w * 0.06, by + h * 0.86, x + w * 0.24, by + h * 0.92);
  ctx.lineTo(x + w * 0.78, by + h * 0.92);
  ctx.quadraticCurveTo(x + w * 0.95, by + h * 0.84, x + w, by + h * 0.46);
  ctx.quadraticCurveTo(x + w * 0.5, by + h * 0.66, x, by + h * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(e.c2 || '#f2c14e', 0.85);
  ctx.lineWidth = Math.max(2, h * 0.03);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.03, by + h * 0.60);
  ctx.quadraticCurveTo(x + w * 0.5, by + h * 0.76, x + w * 0.97, by + h * 0.55);
  ctx.stroke();
  // Canopy arch with ribs + warm interior.
  const cx = x + w * 0.5, topY = by + h * 0.08, baseY = by + h * 0.62;
  ctx.fillStyle = 'rgba(255,180,94,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.30, baseY - topY, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = gradV(ctx, topY, baseY, [
    [0, shade(e.c2 || '#3f6d5a', 0.22)], [1, shade(e.c2 || '#3f6d5a', -0.24)],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.34, baseY - topY, 0, Math.PI, TAU);
  ctx.ellipse(cx, baseY, w * 0.26, (baseY - topY) * 0.86, 0, TAU, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,20,30,0.35)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, baseY, w * 0.34 * Math.abs(Math.cos(i * 0.42)), baseY - topY,
      0, Math.PI, TAU);
    ctx.stroke();
  }
  rim(ctx, cx - w * 0.2, topY + h * 0.03, cx + w * 0.2, topY + h * 0.03,
    'rgba(255,220,160,0.6)', 2.5);
  // Bow lantern on a pole + stern oar.
  line(ctx, x + w * 0.90, by + h * 0.55, x + w * 0.90, by + h * 0.16, '#4a3220', 3.5);
  glow(ctx, x + w * 0.90, by + h * 0.13, w * 0.20, '#ffb45e', 0.6);
  ctx.fillStyle = '#e4572e';
  ell(ctx, x + w * 0.90, by + h * 0.13, w * 0.045, h * 0.075);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  circ(ctx, x + w * 0.90, by + h * 0.13, w * 0.018);
  ctx.fill();
  line(ctx, x + w * 0.10, by + h * 0.58, x - w * 0.02, by + h * 0.88, '#6b4226', 4);
}

function paintBridge(ctx, e) {
  const { x, y, w, h } = e;
  const deckY = (fx) => y + h * (0.46 - Math.sin(fx * Math.PI) * 0.30);
  // Arch body.
  ctx.fillStyle = gradV(ctx, y, y + h, [[0, shade(e.c, 0.12)], [1, shade(e.c, -0.30)]]);
  ctx.beginPath();
  ctx.moveTo(x, deckY(0));
  for (let i = 1; i <= 24; i++) ctx.lineTo(x + (w * i) / 24, deckY(i / 24));
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w * 0.80, y + h);
  ctx.bezierCurveTo(x + w * 0.72, y + h * 0.42, x + w * 0.28, y + h * 0.42, x + w * 0.20, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  // Arch ring stones.
  ctx.strokeStyle = alpha(e.c2 || '#cfd6f2', 0.55);
  ctx.lineWidth = Math.max(2.5, h * 0.035);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.20, y + h);
  ctx.bezierCurveTo(x + w * 0.28, y + h * 0.42, x + w * 0.72, y + h * 0.42, x + w * 0.80, y + h);
  ctx.stroke();
  for (let i = 1; i < 8; i++) {
    const a = Math.PI * (i / 8);
    const px = x + w / 2 + Math.cos(a) * w * 0.30;
    const py = y + h * 0.98 - Math.sin(a) * h * 0.52;
    line(ctx, px, py, px + Math.cos(a) * 12, py - Math.sin(a) * 12,
      alpha(e.c2 || '#cfd6f2', 0.4), 2);
  }
  // Deck + steps.
  ctx.strokeStyle = shade(e.c, 0.28);
  ctx.lineWidth = Math.max(4, h * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const px = x + (w * i) / 24, py = deckY(i / 24);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Railings: posts + double rail following the arc.
  const posts = 9;
  for (let i = 0; i < posts; i++) {
    const fx = 0.04 + (i / (posts - 1)) * 0.92;
    const px = x + w * fx, py = deckY(fx);
    line(ctx, px, py, px, py - h * 0.20, shade(e.c2 || '#8c2f2f', -0.05), Math.max(3, w * 0.012));
    ctx.fillStyle = '#f2c14e';
    circ(ctx, px, py - h * 0.215, Math.max(2.4, h * 0.032));
    ctx.fill();
  }
  for (const lift of [0.20, 0.11]) {
    ctx.strokeStyle = shade(e.c2 || '#8c2f2f', 0.10);
    ctx.lineWidth = Math.max(2.5, h * 0.035);
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const fx = 0.04 + (i / 24) * 0.92;
      const px = x + w * fx, py = deckY(fx) - h * lift;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

function paintTree(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e, 0.12);
  const cx = x + w / 2;
  // Trunk + branches.
  ctx.strokeStyle = '#4a3220';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(5, w * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx, y + h);
  ctx.quadraticCurveTo(cx - w * 0.06, y + h * 0.72, cx + w * 0.02, y + h * 0.48);
  ctx.stroke();
  ctx.lineWidth = Math.max(3, w * 0.04);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, y + h * 0.60);
    ctx.quadraticCurveTo(cx + s * w * 0.24, y + h * 0.48, cx + s * w * 0.36, y + h * 0.34);
    ctx.stroke();
  }
  // Layered canopy blobs, dark rim to lit top.
  const blobs = [
    [0.30, 0.36, 0.30], [0.68, 0.34, 0.32], [0.50, 0.20, 0.36],
    [0.22, 0.50, 0.24], [0.78, 0.50, 0.25], [0.50, 0.42, 0.34],
  ];
  for (const [fx, fy, fr] of blobs) {
    ctx.fillStyle = shade(e.c, -0.22);
    circ(ctx, x + w * fx, y + h * fy + 4, w * fr * 0.62);
    ctx.fill();
  }
  for (const [fx, fy, fr] of blobs) {
    const g = ctx.createRadialGradient(
      x + w * fx - w * fr * 0.2, y + h * fy - h * 0.06, 4,
      x + w * fx, y + h * fy, w * fr * 0.62);
    g.addColorStop(0, shade(e.c, 0.30));
    g.addColorStop(1, shade(e.c, -0.10));
    ctx.fillStyle = g;
    circ(ctx, x + w * fx, y + h * fy, w * fr * 0.62);
    ctx.fill();
  }
  // Blossom / fruit dots + hanging mini lanterns.
  for (let i = 0; i < 16; i++) {
    const bx = x + w * (0.14 + seeded(e.id, i) * 0.72);
    const by = y + h * (0.08 + seeded(e.id, i + 30) * 0.46);
    ctx.fillStyle = alpha(e.c2 || '#f2a7c3', 0.9);
    circ(ctx, bx, by, 2.6 + seeded(e.id, i + 60) * 2.6);
    ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    const lx = x + w * (0.26 + i * 0.24);
    const ly = y + h * (0.56 + (i % 2) * 0.07);
    line(ctx, lx, ly - h * 0.10, lx, ly, 'rgba(240,220,180,0.7)', 1.6);
    glow(ctx, lx, ly + h * 0.045, w * 0.16, '#ffb45e', 0.55);
    ctx.fillStyle = i % 2 ? '#e4572e' : '#f2c14e';
    ell(ctx, lx, ly + h * 0.045, w * 0.045, h * 0.05);
    ctx.fill();
  }
}

function paintPine(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e, 0.11);
  const lean = (seeded(e.id, 3) - 0.5) * w * 0.16;
  // Gnarled trunk in segments.
  ctx.strokeStyle = '#3d2a1c';
  ctx.lineCap = 'round';
  let px = x + w * 0.46, py = y + h;
  const joints = [[0.44, 0.74], [0.52, 0.52], [0.46, 0.32], [0.54, 0.14]];
  ctx.lineWidth = Math.max(6, w * 0.085);
  ctx.beginPath();
  ctx.moveTo(px, py);
  for (const [fx, fy] of joints) {
    px = x + w * fx + lean * (1 - fy);
    py = y + h * fy;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,150,0.30)';
  ctx.lineWidth = Math.max(2, w * 0.025);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.42, y + h * 0.98);
  ctx.lineTo(x + w * 0.50 + lean * 0.5, y + h * 0.55);
  ctx.stroke();
  // Flat needle pads, widest at the bottom.
  const pads = [
    [0.34, 0.66, 0.34], [0.68, 0.58, 0.32], [0.36, 0.42, 0.30],
    [0.66, 0.34, 0.28], [0.52, 0.14, 0.30],
  ];
  for (const [fx, fy, fr] of pads) {
    const cx = x + w * fx + lean * (1 - fy), cy = y + h * fy;
    // Branch stub.
    line(ctx, x + w * 0.48 + lean * (1 - fy), cy + h * 0.05, cx, cy, '#3d2a1c',
      Math.max(3, w * 0.035));
    ctx.fillStyle = shade(e.c, -0.30);
    ell(ctx, cx, cy + h * 0.035, w * fr, h * 0.085);
    ctx.fill();
    const g = ctx.createRadialGradient(cx, cy - h * 0.05, 4, cx, cy, w * fr);
    g.addColorStop(0, shade(e.c, 0.32));
    g.addColorStop(1, shade(e.c, -0.08));
    ctx.fillStyle = g;
    ell(ctx, cx, cy, w * fr, h * 0.085);
    ctx.fill();
    // Needle ticks along the pad edge.
    ctx.strokeStyle = alpha(shade(e.c, 0.35), 0.7);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.08 + (i / 8) * 0.84);
      const ex = cx + Math.cos(a) * w * fr * 0.96;
      const ey = cy + Math.sin(a) * h * 0.075;
      line(ctx, ex, ey, ex + Math.cos(a) * 6, ey + 5, alpha(shade(e.c, 0.3), 0.65), 1.6);
    }
  }
  // A couple of pine cones.
  ctx.fillStyle = e.c2 || '#a9743f';
  for (const [fx, fy] of [[0.30, 0.74], [0.72, 0.66]]) {
    ell(ctx, x + w * fx, y + h * fy, w * 0.035, h * 0.05);
    ctx.fill();
  }
}

function paintPagoda(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e, 0.10);
  const tiers = 4;
  const tierH = (h * 0.86) / tiers;
  for (let i = tiers - 1; i >= 0; i--) {
    const fy = i / tiers; // 0 top .. 1 bottom
    const tw = w * (0.52 + fy * 0.48);
    const tx = x + (w - tw) / 2;
    const ty = y + h * 0.10 + i * tierH;
    // Chamber with lit windows.
    ctx.fillStyle = gradV(ctx, ty, ty + tierH, [
      [0, shade(e.c2 || '#7a4a3a', 0.14)], [1, shade(e.c2 || '#7a4a3a', -0.26)],
    ]);
    const bodyW = tw * 0.66;
    rr(ctx, x + (w - bodyW) / 2, ty + tierH * 0.34, bodyW, tierH * 0.70, 3);
    ctx.fill();
    const wins = 3;
    for (let k = 0; k < wins; k++) {
      const wx = x + w / 2 + (k - 1) * bodyW * 0.30;
      glow(ctx, wx, ty + tierH * 0.68, tierH * 0.34, '#ffb45e', 0.4);
      ctx.fillStyle = '#ffd98a';
      rr(ctx, wx - bodyW * 0.085, ty + tierH * 0.50, bodyW * 0.17, tierH * 0.36, 3);
      ctx.fill();
      line(ctx, wx, ty + tierH * 0.50, wx, ty + tierH * 0.86, 'rgba(90,50,30,0.8)', 1.8);
    }
    // Roof slab + corner bells.
    roofSlab(ctx, tx, ty - tierH * 0.06, tw, tierH * 0.52, e.c, shade(e.c, -0.15));
    ctx.fillStyle = '#f2c14e';
    for (const s of [0.03, 0.97]) {
      circ(ctx, tx + tw * s, ty + tierH * 0.40, Math.max(2.2, w * 0.016));
      ctx.fill();
    }
  }
  // Finial spire.
  const cx = x + w / 2;
  line(ctx, cx, y + h * 0.12, cx, y, '#f2c14e', Math.max(2.5, w * 0.02));
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#f2c14e';
    ell(ctx, cx, y + h * (0.035 + i * 0.032), w * (0.045 - i * 0.009), h * 0.014);
    ctx.fill();
  }
  glow(ctx, cx, y + h * 0.02, w * 0.16, '#ffe9b8', 0.5);
  ctx.fillStyle = '#ffe9b8';
  circ(ctx, cx, y + h * 0.015, Math.max(2.6, w * 0.024));
  ctx.fill();
  // Stone base.
  ctx.fillStyle = 'rgba(130,138,180,0.75)';
  rr(ctx, x + w * 0.08, y + h * 0.955, w * 0.84, h * 0.045, 3);
  ctx.fill();
}

function paintStone(ctx, e) {
  // Stone garden lantern: base, pillar, glowing firebox, cap, jewel.
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  shadow(ctx, e, 0.12);
  const stone = e.c, dark = shade(stone, -0.28), lit = shade(stone, 0.22);
  ctx.fillStyle = gradV(ctx, y + h * 0.86, y + h, [[0, lit], [1, dark]]);
  rr(ctx, x + w * 0.16, y + h * 0.86, w * 0.68, h * 0.14, 4);
  ctx.fill();
  ctx.fillStyle = gradV(ctx, y + h * 0.52, y + h * 0.88, [[0, lit], [1, dark]]);
  rr(ctx, cx - w * 0.13, y + h * 0.52, w * 0.26, h * 0.36, 4);
  ctx.fill();
  ctx.fillStyle = shade(stone, -0.05);
  rr(ctx, x + w * 0.20, y + h * 0.46, w * 0.60, h * 0.08, 3);
  ctx.fill();
  // Firebox with a warm window.
  ctx.fillStyle = gradV(ctx, y + h * 0.20, y + h * 0.47, [[0, lit], [1, dark]]);
  rr(ctx, x + w * 0.22, y + h * 0.20, w * 0.56, h * 0.27, 4);
  ctx.fill();
  glow(ctx, cx, y + h * 0.335, w * 0.85, '#ffb45e', 0.55);
  ctx.fillStyle = gradV(ctx, y + h * 0.24, y + h * 0.43, [
    [0, '#fff3c4'], [1, e.c2 || '#ffb45e'],
  ]);
  rr(ctx, cx - w * 0.16, y + h * 0.245, w * 0.32, h * 0.18, 4);
  ctx.fill();
  line(ctx, cx, y + h * 0.245, cx, y + h * 0.425, 'rgba(70,50,40,0.85)', 2.4);
  line(ctx, cx - w * 0.16, y + h * 0.335, cx + w * 0.16, y + h * 0.335,
    'rgba(70,50,40,0.85)', 2.4);
  // Cap roof + jewel.
  roofSlab(ctx, x + w * 0.04, y + h * 0.02, w * 0.92, h * 0.20, shade(stone, -0.08), dark);
  ctx.fillStyle = lit;
  circ(ctx, cx, y + h * 0.015, w * 0.075);
  ctx.fill();
  // Moss flecks.
  ctx.fillStyle = 'rgba(110,160,90,0.55)';
  for (let i = 0; i < 6; i++) {
    circ(ctx, x + w * (0.2 + seeded(e.id, i) * 0.6), y + h * (0.5 + seeded(e.id, i + 8) * 0.44),
      2 + seeded(e.id, i + 16) * 3);
    ctx.fill();
  }
}

function paintLamp(ctx, e) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  shadow(ctx, e, 0.10);
  // Post with a curled bracket.
  ctx.strokeStyle = shade(e.c, -0.1);
  ctx.lineWidth = Math.max(4, w * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, y + h);
  ctx.lineTo(cx, y + h * 0.16);
  ctx.quadraticCurveTo(cx, y + h * 0.04, cx + w * 0.30, y + h * 0.05);
  ctx.stroke();
  ctx.fillStyle = shade(e.c, -0.2);
  ell(ctx, cx, y + h * 0.99, w * 0.24, h * 0.03);
  ctx.fill();
  rr(ctx, cx - w * 0.10, y + h * 0.80, w * 0.20, h * 0.06, 3);
  ctx.fill();
  // Hanging lantern box.
  const lx = cx + w * 0.30, ly = y + h * 0.05;
  line(ctx, lx, ly, lx, ly + h * 0.07, 'rgba(240,220,180,0.8)', 2);
  glow(ctx, lx, ly + h * 0.20, w * 0.95, '#ffb45e', 0.6);
  const bw = w * 0.42, bh = h * 0.26;
  ctx.fillStyle = gradV(ctx, ly + h * 0.07, ly + h * 0.07 + bh, [
    [0, '#fff3c4'], [0.6, e.c2 || '#ffb45e'], [1, shade(e.c2 || '#ffb45e', -0.2)],
  ]);
  rr(ctx, lx - bw / 2, ly + h * 0.07, bw, bh, 6);
  ctx.fill();
  ctx.strokeStyle = shade(e.c, -0.25);
  ctx.lineWidth = Math.max(2.4, w * 0.04);
  rr(ctx, lx - bw / 2, ly + h * 0.07, bw, bh, 6);
  ctx.stroke();
  line(ctx, lx, ly + h * 0.07, lx, ly + h * 0.07 + bh, shade(e.c, -0.25), 2);
  // Cap + tassel.
  roofSlab(ctx, lx - bw * 0.68, ly + h * 0.015, bw * 1.36, h * 0.075, shade(e.c, -0.05), e.c);
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 2.2;
  for (let i = -1; i <= 1; i++) {
    line(ctx, lx + i * 4, ly + h * 0.07 + bh, lx + i * 6, ly + h * 0.07 + bh + h * 0.09,
      '#c0392b', 2.2);
  }
}

function paintPerson(ctx, e) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  shadow(ctx, e, 0.12);
  const robe = e.c, trim = e.c2 || '#f2c14e';
  // Flowing robe.
  ctx.fillStyle = gradV(ctx, y + h * 0.24, y + h, [
    [0, shade(robe, 0.18)], [0.6, robe], [1, shade(robe, -0.30)],
  ]);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.20, y + h * 0.26);
  ctx.bezierCurveTo(cx - w * 0.34, y + h * 0.55, cx - w * 0.44, y + h * 0.85, cx - w * 0.46, y + h * 0.99);
  ctx.quadraticCurveTo(cx, y + h * 1.03, cx + w * 0.46, y + h * 0.99);
  ctx.bezierCurveTo(cx + w * 0.44, y + h * 0.85, cx + w * 0.34, y + h * 0.55, cx + w * 0.20, y + h * 0.26);
  ctx.quadraticCurveTo(cx, y + h * 0.20, cx - w * 0.20, y + h * 0.26);
  ctx.closePath();
  ctx.fill();
  // Sleeves.
  ctx.fillStyle = shade(robe, -0.10);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * w * 0.18, y + h * 0.30);
    ctx.quadraticCurveTo(cx + s * w * 0.48, y + h * 0.44, cx + s * w * 0.42, y + h * 0.66);
    ctx.quadraticCurveTo(cx + s * w * 0.30, y + h * 0.70, cx + s * w * 0.24, y + h * 0.52);
    ctx.closePath();
    ctx.fill();
  }
  // Cross collar + sash + hem trim.
  ctx.strokeStyle = trim;
  ctx.lineWidth = Math.max(2.5, w * 0.045);
  line(ctx, cx - w * 0.16, y + h * 0.25, cx + w * 0.10, y + h * 0.44, trim, Math.max(2.5, w * 0.045));
  line(ctx, cx + w * 0.16, y + h * 0.25, cx - w * 0.02, y + h * 0.42, trim, Math.max(2.5, w * 0.045));
  ctx.fillStyle = shade(trim, -0.08);
  rr(ctx, cx - w * 0.27, y + h * 0.50, w * 0.54, h * 0.07, 3);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  circ(ctx, cx + w * 0.10, y + h * 0.535, Math.max(2.6, w * 0.05));
  ctx.fill();
  line(ctx, cx + w * 0.10, y + h * 0.56, cx + w * 0.13, y + h * 0.72, '#c0392b', 2.4);
  ctx.strokeStyle = alpha(trim, 0.8);
  ctx.lineWidth = Math.max(2, w * 0.035);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.44, y + h * 0.94);
  ctx.quadraticCurveTo(cx, y + h * 0.99, cx + w * 0.44, y + h * 0.94);
  ctx.stroke();
  // Head + hair bun + hat brim.
  const hy = y + h * 0.155, hr = w * 0.185;
  ctx.fillStyle = '#f2c9a4';
  circ(ctx, cx, hy, hr);
  ctx.fill();
  ctx.fillStyle = '#2b2135';
  ctx.beginPath();
  ctx.ellipse(cx, hy - hr * 0.34, hr * 1.02, hr * 0.78, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  circ(ctx, cx, hy - hr * 1.12, hr * 0.42);
  ctx.fill();
  ctx.fillStyle = trim;
  circ(ctx, cx + hr * 0.3, hy - hr * 1.2, hr * 0.16);
  ctx.fill();
  // Simple serene face.
  ctx.strokeStyle = 'rgba(60,36,30,0.85)';
  ctx.lineWidth = Math.max(1.6, w * 0.026);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * hr * 0.38, hy + hr * 0.08, hr * 0.16, hr * 0.11, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }
  ctx.strokeStyle = '#b3543f';
  ctx.beginPath();
  ctx.ellipse(cx, hy + hr * 0.42, hr * 0.20, hr * 0.13, 0, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,140,160,0.5)';
  circ(ctx, cx - hr * 0.62, hy + hr * 0.34, hr * 0.20);
  ctx.fill();
  circ(ctx, cx + hr * 0.62, hy + hr * 0.34, hr * 0.20);
  ctx.fill();
  // Hand lantern on a short stick.
  const hx = cx + w * 0.44, hyy = y + h * 0.66;
  line(ctx, hx - w * 0.06, hyy - h * 0.10, hx + w * 0.10, hyy - h * 0.02, '#6b4226', 3);
  glow(ctx, hx + w * 0.10, hyy + h * 0.06, w * 0.42, '#ffb45e', 0.55);
  ctx.fillStyle = '#e4572e';
  ell(ctx, hx + w * 0.10, hyy + h * 0.06, w * 0.085, h * 0.065);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  circ(ctx, hx + w * 0.10, hyy + h * 0.06, w * 0.03);
  ctx.fill();
}

function paintBanner(ctx, e) {
  const { x, y, w, h } = e;
  // Crossbar + finials.
  line(ctx, x - w * 0.08, y + h * 0.03, x + w * 1.08, y + h * 0.03, '#4a3220',
    Math.max(3.5, w * 0.06));
  ctx.fillStyle = '#f2c14e';
  circ(ctx, x - w * 0.08, y + h * 0.03, Math.max(3, w * 0.055));
  ctx.fill();
  circ(ctx, x + w * 1.08, y + h * 0.03, Math.max(3, w * 0.055));
  ctx.fill();
  // Cloth with a wavy swallow-tail bottom.
  const cloth = gradV(ctx, y, y + h, [[0, shade(e.c, 0.16)], [1, shade(e.c, -0.24)]]);
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.05);
  ctx.lineTo(x + w, y + h * 0.05);
  ctx.lineTo(x + w, y + h * 0.92);
  ctx.quadraticCurveTo(x + w * 0.72, y + h * 0.80, x + w * 0.5, y + h * 0.97);
  ctx.quadraticCurveTo(x + w * 0.28, y + h * 0.80, x, y + h * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(e.c2 || '#f2c14e', 0.9);
  ctx.lineWidth = Math.max(2, w * 0.035);
  rr(ctx, x + w * 0.09, y + h * 0.10, w * 0.82, h * 0.72, 4);
  ctx.stroke();
  // Fold shading.
  ctx.fillStyle = 'rgba(10,10,40,0.14)';
  ctx.fillRect(x + w * 0.30, y + h * 0.05, w * 0.10, h * 0.82);
  ctx.fillRect(x + w * 0.64, y + h * 0.05, w * 0.08, h * 0.82);
  if (e.glyph) {
    const chars = [...e.glyph];
    chars.forEach((ch, i) => {
      glyphText(ctx, ch, x + w / 2, y + h * (0.24 + (i * 0.52) / Math.max(1, chars.length)),
        Math.min(w * 0.62, (h * 0.62) / chars.length), e.c2 || '#ffe9b8');
    });
  } else {
    ctx.fillStyle = alpha(e.c2 || '#f2c14e', 0.95);
    circ(ctx, x + w / 2, y + h * 0.34, w * 0.20);
    ctx.fill();
    glyphText(ctx, 'L', x + w / 2, y + h * 0.345, w * 0.30, shade(e.c, -0.25));
  }
  // Fringe.
  ctx.strokeStyle = e.c2 || '#f2c14e';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const fx = x + w * (0.14 + i * 0.18);
    line(ctx, fx, y + h * 0.90, fx, y + h * 0.99, e.c2 || '#f2c14e', 2);
  }
}

function paintWindow(ctx, e) {
  const { x, y, w, h } = e;
  glow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.85, '#ffb45e', 0.38);
  // Lit panes.
  ctx.fillStyle = gradV(ctx, y, y + h, [
    [0, '#fff0c0'], [0.55, e.c], [1, shade(e.c, -0.18)],
  ]);
  rr(ctx, x, y, w, h, 5);
  ctx.fill();
  // Silhouette of a vase / plant inside, seeded side.
  const sx = x + w * (seeded(e.id, 5) > 0.5 ? 0.30 : 0.68);
  ctx.fillStyle = 'rgba(90,45,30,0.75)';
  ell(ctx, sx, y + h * 0.80, w * 0.09, h * 0.13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,90,50,0.85)';
  ctx.lineWidth = 2.2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h * 0.70);
    ctx.quadraticCurveTo(sx + i * w * 0.08, y + h * 0.52, sx + i * w * 0.13, y + h * 0.42);
    ctx.stroke();
    ctx.fillStyle = 'rgba(232,140,160,0.9)';
    circ(ctx, sx + i * w * 0.13, y + h * 0.42, Math.max(2.4, w * 0.035));
    ctx.fill();
  }
  // Lattice frame.
  const frame = e.c2 || '#5a3d2a';
  ctx.strokeStyle = frame;
  ctx.lineWidth = Math.max(4, w * 0.055);
  rr(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.lineWidth = Math.max(2.2, w * 0.03);
  line(ctx, x + w / 2, y, x + w / 2, y + h, frame, Math.max(2.2, w * 0.03));
  line(ctx, x, y + h / 2, x + w, y + h / 2, frame, Math.max(2.2, w * 0.03));
  for (const fx of [0.25, 0.75]) {
    line(ctx, x + w * fx, y, x + w * fx, y + h, alpha(frame, 0.7), Math.max(1.6, w * 0.02));
  }
  // Sill with flower pots.
  ctx.fillStyle = shade(frame, -0.1);
  rr(ctx, x - w * 0.05, y + h, w * 1.10, h * 0.07, 3);
  ctx.fill();
  for (const fx of [0.18, 0.82]) {
    ctx.fillStyle = '#b3543f';
    poly(ctx, [[x + w * fx - w * 0.07, y + h * 1.0], [x + w * fx + w * 0.07, y + h * 1.0],
      [x + w * fx + w * 0.05, y + h * 0.90], [x + w * fx - w * 0.05, y + h * 0.90]]);
    ctx.fill();
    ctx.fillStyle = '#7fb069';
    circ(ctx, x + w * fx, y + h * 0.88, w * 0.06);
    ctx.fill();
  }
}

function paintReflection(ctx, e, t) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  const shimmer = Math.sin(t * 1.6 + (hashStr(e.id) % 100) / 16);
  // Elongated glow column.
  const g = ctx.createRadialGradient(cx, y + h * 0.3, 2, cx, y + h * 0.45, w * 0.55);
  g.addColorStop(0, alpha(e.c, 0.55));
  g.addColorStop(1, alpha(e.c, 0));
  ctx.save();
  ctx.translate(cx, y + h / 2);
  ctx.scale(1, Math.max(0.4, h / Math.max(1, w)));
  ctx.translate(-cx, -(y + h / 2));
  ctx.fillStyle = g;
  circ(ctx, cx, y + h / 2, w * 0.55);
  ctx.fill();
  ctx.restore();
  // Broken horizontal streaks, widening downward.
  const rows = 7;
  for (let i = 0; i < rows; i++) {
    const fy = i / (rows - 1);
    const ry = y + h * (0.06 + fy * 0.88);
    const rw = w * (0.16 + fy * 0.34) * (0.8 + seeded(e.id, i) * 0.45);
    const off = (seeded(e.id, i + 20) - 0.5) * w * 0.22 + shimmer * (2 + fy * 3);
    ctx.strokeStyle = alpha(mix(e.c, '#ffffff', 0.25), 0.75 - fy * 0.45);
    ctx.lineWidth = Math.max(2, h * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + off - rw / 2, ry);
    ctx.quadraticCurveTo(cx + off, ry + 2.5, cx + off + rw / 2, ry);
    ctx.stroke();
  }
  if (e.c2) {
    ctx.strokeStyle = alpha(e.c2, 0.5);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ry = y + h * (0.2 + i * 0.3);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.1, ry);
      ctx.quadraticCurveTo(cx, ry + 4, x + w * 0.9, ry);
      ctx.stroke();
    }
  }
}

function paintHill(ctx, e) {
  const { x, y, w, h } = e;
  ctx.fillStyle = gradV(ctx, y, y + h, [[0, shade(e.c, 0.16)], [1, shade(e.c, -0.30)]]);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.bezierCurveTo(x + w * 0.18, y + h * 0.30, x + w * 0.34, y + h * 0.06, x + w * 0.52, y + h * 0.10);
  ctx.bezierCurveTo(x + w * 0.72, y + h * 0.14, x + w * 0.86, y + h * 0.48, x + w, y + h);
  ctx.closePath();
  ctx.fill();
  // Moonlit crest.
  ctx.strokeStyle = 'rgba(255,225,170,0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.16, y + h * 0.38);
  ctx.bezierCurveTo(x + w * 0.34, y + h * 0.08, x + w * 0.52, y + h * 0.10, x + w * 0.70, y + h * 0.16);
  ctx.stroke();
  // Tiny pines + a distant pavilion silhouette.
  ctx.fillStyle = shade(e.c, -0.38);
  for (let i = 0; i < 7; i++) {
    const fx = 0.14 + seeded(e.id, i) * 0.72;
    const fy = 0.30 + Math.abs(fx - 0.52) * 0.55 + seeded(e.id, i + 9) * 0.18;
    const px = x + w * fx, py = y + h * fy, s = h * (0.10 + seeded(e.id, i + 18) * 0.08);
    poly(ctx, [[px - s * 0.32, py], [px + s * 0.32, py], [px, py - s]]);
    ctx.fill();
    ctx.fillRect(px - 1.5, py, 3, s * 0.3);
  }
  const px = x + w * 0.52, py = y + h * 0.10;
  ctx.fillRect(px - w * 0.035, py - h * 0.10, w * 0.07, h * 0.10);
  poly(ctx, [[px - w * 0.065, py - h * 0.10], [px + w * 0.065, py - h * 0.10], [px, py - h * 0.20]]);
  ctx.fill();
  glow(ctx, px, py - h * 0.05, w * 0.07, '#ffb45e', 0.7);
  ctx.fillStyle = '#ffd98a';
  circ(ctx, px, py - h * 0.05, Math.max(2, w * 0.012));
  ctx.fill();
  // Mist band at the foot.
  ctx.fillStyle = gradV(ctx, y + h * 0.72, y + h, [
    [0, 'rgba(200,210,255,0)'], [1, 'rgba(200,210,255,0.20)'],
  ]);
  ctx.fillRect(x, y + h * 0.72, w, h * 0.28);
}

function paintTower(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e, 0.10);
  const cx = x + w / 2;
  // Tapered stone base.
  ctx.fillStyle = gradV(ctx, y + h * 0.45, y + h, [
    [0, shade(e.c, 0.10)], [1, shade(e.c, -0.30)],
  ]);
  poly(ctx, [[x + w * 0.16, y + h * 0.48], [x + w * 0.84, y + h * 0.48],
    [x + w * 0.94, y + h], [x + w * 0.06, y + h]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,18,44,0.30)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const fy = 0.48 + i * 0.13;
    line(ctx, x + w * (0.16 - i * 0.025), y + h * fy, x + w * (0.84 + i * 0.025), y + h * fy,
      'rgba(16,18,44,0.28)', 2);
  }
  // Arched doorway with warm light.
  glow(ctx, cx, y + h * 0.82, w * 0.34, '#ffb45e', 0.45);
  ctx.fillStyle = gradV(ctx, y + h * 0.66, y + h, [[0, '#ffd98a'], [1, '#b3543f']]);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.13, y + h);
  ctx.lineTo(cx - w * 0.13, y + h * 0.76);
  ctx.ellipse(cx, y + h * 0.76, w * 0.13, h * 0.09, 0, Math.PI, TAU);
  ctx.lineTo(cx + w * 0.13, y + h);
  ctx.closePath();
  ctx.fill();
  // Open upper chamber: columns + big drum / bell.
  const chamberY = y + h * 0.20, chamberH = h * 0.28;
  ctx.fillStyle = 'rgba(255,180,94,0.22)';
  ctx.fillRect(x + w * 0.16, chamberY, w * 0.68, chamberH);
  glow(ctx, cx, chamberY + chamberH / 2, w * 0.55, '#ffb45e', 0.4);
  ctx.fillStyle = e.c2 || '#b03a48';
  ell(ctx, cx, chamberY + chamberH * 0.52, w * 0.24, chamberH * 0.40);
  ctx.fill();
  ctx.fillStyle = '#f3e5cf';
  ell(ctx, cx, chamberY + chamberH * 0.52, w * 0.185, chamberH * 0.31);
  ctx.fill();
  ctx.fillStyle = e.c2 || '#b03a48';
  circ(ctx, cx, chamberY + chamberH * 0.52, w * 0.045);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    circ(ctx, cx + Math.cos(a) * w * 0.215,
      chamberY + chamberH * 0.52 + Math.sin(a) * chamberH * 0.355, Math.max(1.8, w * 0.014));
    ctx.fill();
  }
  ctx.fillStyle = shade(e.c2 || '#6b4226', -0.25);
  for (const fx of [0.16, 0.80]) ctx.fillRect(x + w * fx, chamberY, w * 0.045, chamberH);
  ctx.fillRect(x + w * 0.10, chamberY + chamberH - 4, w * 0.80, 6);
  // Double roof.
  roofSlab(ctx, x + w * 0.06, y + h * 0.10, w * 0.88, h * 0.13, shade(e.c, -0.18), e.c2);
  roofSlab(ctx, x + w * 0.20, y, w * 0.60, h * 0.11, shade(e.c, -0.10), e.c2);
  ctx.fillStyle = '#f2c14e';
  circ(ctx, cx, y - 2, Math.max(2.6, w * 0.022));
  ctx.fill();
}

function paintGate(ctx, e) {
  const { x, y, w, h } = e;
  shadow(ctx, e, 0.08);
  const pillar = e.c, beam = e.c2 || '#8c2f2f';
  // Pillars with stone feet.
  for (const fx of [0.14, 0.82]) {
    ctx.fillStyle = gradV(ctx, y + h * 0.18, y + h, [
      [0, shade(pillar, 0.16)], [1, shade(pillar, -0.28)],
    ]);
    rr(ctx, x + w * fx, y + h * 0.18, w * 0.055, h * 0.82, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(130,138,180,0.8)';
    rr(ctx, x + w * fx - w * 0.02, y + h * 0.93, w * 0.095, h * 0.07, 3);
    ctx.fill();
    rim(ctx, x + w * fx + 2, y + h * 0.20, x + w * fx + 2, y + h * 0.92,
      'rgba(255,205,130,0.4)', 2);
  }
  // Lower beam + plaque.
  ctx.fillStyle = gradV(ctx, y + h * 0.30, y + h * 0.42, [
    [0, shade(beam, 0.14)], [1, shade(beam, -0.22)],
  ]);
  rr(ctx, x + w * 0.05, y + h * 0.30, w * 0.90, h * 0.11, 4);
  ctx.fill();
  ctx.fillStyle = shade(beam, -0.3);
  rr(ctx, x + w * 0.34, y + h * 0.315, w * 0.32, h * 0.085, 3);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2;
  rr(ctx, x + w * 0.34, y + h * 0.315, w * 0.32, h * 0.085, 3);
  ctx.stroke();
  glyphText(ctx, e.glyph || 'FAIR', x + w / 2, y + h * 0.36, h * 0.062, '#ffe9b8');
  // Upper beam + double roof.
  ctx.fillStyle = shade(beam, -0.05);
  rr(ctx, x + w * 0.10, y + h * 0.17, w * 0.80, h * 0.07, 3);
  ctx.fill();
  roofSlab(ctx, x, y + h * 0.055, w, h * 0.14, shade(pillar, -0.22), beam);
  roofSlab(ctx, x + w * 0.24, y - h * 0.01, w * 0.52, h * 0.10, shade(pillar, -0.14), beam);
  // Hanging lanterns under the lower beam.
  for (const fx of [0.26, 0.50, 0.74]) {
    const lx = x + w * fx, ly = y + h * 0.41;
    line(ctx, lx, ly, lx, ly + h * 0.05, 'rgba(240,220,180,0.8)', 2);
    glow(ctx, lx, ly + h * 0.11, w * 0.13, '#ffb45e', 0.6);
    ctx.fillStyle = fx === 0.5 ? '#f2c14e' : '#e4572e';
    ell(ctx, lx, ly + h * 0.11, w * 0.038, h * 0.055);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    circ(ctx, lx, ly + h * 0.11, w * 0.014);
    ctx.fill();
  }
}

function paintDrum(ctx, e) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  shadow(ctx, e, 0.11);
  // Cross stand.
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = Math.max(4, w * 0.05);
  ctx.lineCap = 'round';
  line(ctx, cx - w * 0.30, y + h * 0.72, cx - w * 0.38, y + h, '#4a3220', Math.max(4, w * 0.05));
  line(ctx, cx + w * 0.30, y + h * 0.72, cx + w * 0.38, y + h, '#4a3220', Math.max(4, w * 0.05));
  line(ctx, cx - w * 0.34, y + h * 0.90, cx + w * 0.34, y + h * 0.90, '#4a3220',
    Math.max(3, w * 0.04));
  // Barrel body.
  const bodyY = y + h * 0.16, bodyH = h * 0.58;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(e.c, -0.32));
  g.addColorStop(0.38, shade(e.c, 0.20));
  g.addColorStop(0.65, e.c);
  g.addColorStop(1, shade(e.c, -0.36));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.10, bodyY);
  ctx.bezierCurveTo(x - w * 0.04, bodyY + bodyH * 0.5, x + w * 0.04, bodyY + bodyH, x + w * 0.14, bodyY + bodyH);
  ctx.lineTo(x + w * 0.86, bodyY + bodyH);
  ctx.bezierCurveTo(x + w * 0.96, bodyY + bodyH, x + w * 1.04, bodyY + bodyH * 0.5, x + w * 0.90, bodyY);
  ctx.closePath();
  ctx.fill();
  // Drumhead.
  ctx.fillStyle = gradV(ctx, bodyY - h * 0.06, bodyY + h * 0.08, [
    [0, '#fdf6e0'], [1, e.c2 || '#e8d9b8'],
  ]);
  ell(ctx, cx, bodyY, w * 0.40, h * 0.085);
  ctx.fill();
  ctx.strokeStyle = shade(e.c, -0.35);
  ctx.lineWidth = Math.max(2.5, w * 0.03);
  ell(ctx, cx, bodyY, w * 0.40, h * 0.085);
  ctx.stroke();
  // Studs around both rims + painted motif.
  ctx.fillStyle = '#f2c14e';
  for (let i = 0; i < 9; i++) {
    const fx = 0.14 + (i / 8) * 0.72;
    circ(ctx, x + w * fx, bodyY + bodyH * 0.10, Math.max(2, w * 0.022));
    ctx.fill();
    circ(ctx, x + w * fx, bodyY + bodyH * 0.90, Math.max(2, w * 0.022));
    ctx.fill();
  }
  if (e.glyph) glyphText(ctx, e.glyph, cx, bodyY + bodyH * 0.52, Math.min(w, h) * 0.36, '#ffe9b8');
  else {
    ctx.strokeStyle = 'rgba(255,233,184,0.85)';
    ctx.lineWidth = Math.max(2.5, w * 0.03);
    circ(ctx, cx, bodyY + bodyH * 0.52, w * 0.14);
    ctx.stroke();
    ctx.fillStyle = '#ffe9b8';
    circ(ctx, cx, bodyY + bodyH * 0.52, w * 0.05);
    ctx.fill();
  }
  // Drumsticks resting on top.
  for (const s of [-1, 1]) {
    line(ctx, cx + s * w * 0.06, bodyY - h * 0.03, cx + s * w * 0.42, bodyY - h * 0.16,
      '#c89b62', Math.max(3, w * 0.035));
    ctx.fillStyle = '#e4572e';
    circ(ctx, cx + s * w * 0.44, bodyY - h * 0.165, Math.max(3.4, w * 0.045));
    ctx.fill();
  }
}

function paintUmbrella(ctx, e) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  shadow(ctx, e, 0.10);
  // Pole + curved handle.
  ctx.strokeStyle = '#5a3d2a';
  ctx.lineWidth = Math.max(3.5, w * 0.035);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, y + h * 0.10);
  ctx.lineTo(cx, y + h * 0.92);
  ctx.quadraticCurveTo(cx, y + h * 1.0, cx + w * 0.10, y + h * 0.97);
  ctx.stroke();
  // Paper canopy: scalloped half-disc with ribs and painted blossoms.
  const cy = y + h * 0.34, rx = w * 0.5, ry = h * 0.30;
  const g = ctx.createRadialGradient(cx, cy - ry * 0.4, 6, cx, cy, rx);
  g.addColorStop(0, shade(e.c, 0.38));
  g.addColorStop(0.7, e.c);
  g.addColorStop(1, shade(e.c, -0.20));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, TAU);
  const scallops = 6;
  for (let i = 0; i < scallops; i++) {
    const fx = 1 - (i + 0.5) / scallops;
    ctx.quadraticCurveTo(x + w * fx, cy + h * 0.075, x + w * (1 - (i + 1) / scallops), cy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(shade(e.c, -0.4), 0.55);
  ctx.lineWidth = 1.8;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    line(ctx, cx, cy - ry * 0.92, cx + Math.cos(a) * rx * 0.99, cy + Math.sin(a) * ry * 0.99,
      alpha(shade(e.c, -0.4), 0.45), 1.8);
  }
  for (let i = 0; i < 7; i++) {
    const bx = x + w * (0.16 + seeded(e.id, i) * 0.68);
    const by = cy - ry * (0.25 + seeded(e.id, i + 9) * 0.6);
    ctx.fillStyle = alpha(e.c2 || '#f2a7c3', 0.95);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * TAU;
      circ(ctx, bx + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 3.6);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c14e';
    circ(ctx, bx, by, 2.6);
    ctx.fill();
  }
  // Finial + hanging tassels.
  ctx.fillStyle = '#f2c14e';
  circ(ctx, cx, cy - ry - h * 0.015, Math.max(3, w * 0.032));
  ctx.fill();
  ctx.strokeStyle = e.c2 || '#c0392b';
  ctx.lineWidth = 2;
  for (const fx of [0.06, 0.5, 0.94]) {
    line(ctx, x + w * fx, cy + h * 0.03, x + w * fx, cy + h * 0.13, e.c2 || '#c0392b', 2);
    ctx.fillStyle = e.c2 || '#c0392b';
    circ(ctx, x + w * fx, cy + h * 0.145, Math.max(2.4, w * 0.026));
    ctx.fill();
  }
  glow(ctx, cx, cy, w * 0.55, mix(e.c, '#ffb45e', 0.5), 0.22);
}

function paintKite(ctx, e, t) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  const sway = Math.sin(t * 0.9 + (hashStr(e.id) % 100) / 16) * 2;
  const top = [cx + sway, y], right = [x + w, y + h * 0.34];
  const bottom = [cx + sway * 0.5, y + h * 0.68], left = [x, y + h * 0.34];
  const mid = [cx + sway * 0.7, y + h * 0.34];
  // String trailing down-left.
  ctx.strokeStyle = 'rgba(240,230,210,0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(mid[0], mid[1]);
  ctx.bezierCurveTo(cx - w * 0.3, y + h * 0.62, cx - w * 0.62, y + h * 0.78, cx - w * 0.55, y + h);
  ctx.stroke();
  // Four colored panels.
  const panels = [
    [top, right, mid, e.c], [right, bottom, mid, e.c2 || '#f2c14e'],
    [bottom, left, mid, shade(e.c, -0.18)], [left, top, mid, shade(e.c2 || '#f2c14e', -0.12)],
  ];
  for (const [a, b, c, color] of panels) {
    ctx.fillStyle = color;
    poly(ctx, [a, b, c]);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(40,26,20,0.7)';
  ctx.lineWidth = 2.2;
  poly(ctx, [top, right, bottom, left]);
  ctx.stroke();
  line(ctx, top[0], top[1], bottom[0], bottom[1], 'rgba(40,26,20,0.55)', 1.8);
  line(ctx, left[0], left[1], right[0], right[1], 'rgba(40,26,20,0.55)', 1.8);
  if (e.glyph) glyphText(ctx, e.glyph, mid[0], mid[1], Math.min(w, h) * 0.30, '#fff8e6');
  else {
    ctx.fillStyle = '#fff8e6';
    circ(ctx, mid[0], mid[1], Math.min(w, h) * 0.07);
    ctx.fill();
  }
  // Bow tail.
  ctx.strokeStyle = 'rgba(240,230,210,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bottom[0], bottom[1]);
  ctx.bezierCurveTo(cx + w * 0.22, y + h * 0.80, cx - w * 0.18, y + h * 0.88, cx + w * 0.08, y + h);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const fy = 0.74 + i * 0.075;
    const bx = cx + Math.sin(i * 1.7) * w * 0.14;
    const by = y + h * fy;
    ctx.fillStyle = i % 2 ? (e.c2 || '#f2c14e') : e.c;
    poly(ctx, [[bx, by], [bx - w * 0.09, by - h * 0.035], [bx - w * 0.09, by + h * 0.035]]);
    ctx.fill();
    poly(ctx, [[bx, by], [bx + w * 0.09, by - h * 0.035], [bx + w * 0.09, by + h * 0.035]]);
    ctx.fill();
  }
}

const PAINTERS = {
  moon: paintMoon, star: paintStar, cloud: paintCloud, roof: paintRoof,
  wall: paintWall, stall: paintStall, awning: paintAwning, lantern: paintLantern,
  sign: paintSign, crate: paintCrate, jar: paintJar, table: paintTable,
  cat: paintCat, bird: paintBird, boat: paintBoat, bridge: paintBridge,
  tree: paintTree, pine: paintPine, pagoda: paintPagoda, stone: paintStone,
  lamp: paintLamp, person: paintPerson, banner: paintBanner, window: paintWindow,
  reflection: paintReflection, hill: paintHill, tower: paintTower, gate: paintGate,
  drum: paintDrum, umbrella: paintUmbrella, kite: paintKite,
};

export const ELEMENT_KINDS = Object.keys(PAINTERS);

// diff engine

/**
 * Resolve the element list for one side. side 0 returns the authored list;
 * side 1 applies every diff in order (several diffs may touch one element).
 */
export function resolveElements(scene, side) {
  const elements = (scene && scene.elements) || [];
  if (!side || !scene || !scene.diffs || scene.diffs.length === 0) {
    return elements.slice();
  }
  const byId = new Map();
  const order = [];
  for (const el of elements) {
    const copy = { ...el };
    byId.set(el.id, copy);
    order.push(copy);
  }
  const added = [];
  const removed = new Set();
  for (const diff of scene.diffs) {
    if (diff.op === 'add') {
      if (diff.element) added.push({ ...diff.element });
      continue;
    }
    const el = byId.get(diff.el);
    if (!el) continue;
    switch (diff.op) {
      case 'remove':
        removed.add(el.id);
        break;
      case 'recolor':
        if (diff.c !== undefined) el.c = diff.c;
        if (diff.c2 !== undefined) el.c2 = diff.c2;
        break;
      case 'move':
        el.x += diff.dx || 0;
        el.y += diff.dy || 0;
        break;
      case 'resize': {
        const s = diff.s || 1;
        const cx = el.x + el.w / 2, cy = el.y + el.h / 2;
        el.w *= s;
        el.h *= s;
        el.x = cx - el.w / 2;
        el.y = cy - el.h / 2;
        break;
      }
      case 'relabel':
        el.glyph = diff.glyph;
        break;
      default:
        break;
    }
  }
  return order.filter((el) => !removed.has(el.id)).concat(added);
}

function normalize(el) {
  return {
    id: el.id ?? el.kind,
    kind: el.kind,
    x: el.x || 0,
    y: el.y || 0,
    w: el.w || 60,
    h: el.h || 60,
    c: el.c || '#e8b34b',
    c2: el.c2,
    glyph: el.glyph,
    flip: !!el.flip,
  };
}

/**
 * Warm pools of light on the street under glowing elements. Drawn from the
 * resolved element list, so a removed/recolored lantern takes its pool with
 * it — the difference reads at thumbnail size, not just up close.
 */
function paintLightPools(ctx, elements) {
  for (const raw of elements) {
    if (raw.kind !== 'lantern' && raw.kind !== 'lamp' && raw.kind !== 'window') continue;
    const e = normalize(raw);
    if (e.y + e.h < 430) continue; // high in the sky: no pool on the street
    const cx = e.x + e.w / 2;
    const cy = Math.min(PANEL_H - 14, Math.max(486, e.y + e.h + 26));
    const r = Math.max(e.w, e.h) * 1.05;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.30);
    ctx.translate(-cx, -cy);
    glow(ctx, cx, cy, r, mix(e.c || '#ffb45e', '#ffb45e', 0.55), 0.34);
    ctx.restore();
  }
}

function drawElement(ctx, raw, t) {
  const e = normalize(raw);
  const painter = PAINTERS[e.kind];
  if (!painter) return;
  ctx.save();
  if (e.flip) {
    ctx.translate(e.x + e.w / 2, 0);
    ctx.scale(-1, 1);
    ctx.translate(-(e.x + e.w / 2), 0);
  }
  // Gentle sway for hanging things: rotate about the top-center anchor by a
  // hair. Peak displacement at the body is ~2 units — hit targets stay put.
  if (e.kind === 'lantern' || e.kind === 'banner' || e.kind === 'sign') {
    const phase = (hashStr(e.id) % 628) / 100;
    const angle = Math.sin(t * 1.25 + phase) * 0.022;
    ctx.translate(e.x + e.w / 2, e.y);
    ctx.rotate(angle);
    ctx.translate(-(e.x + e.w / 2), -e.y);
  }
  painter(ctx, e, t);
  ctx.restore();
}

// public API

/**
 * Draw one panel in panel space (1000x625). side: 0 original, 1 altered.
 * t: ambient time in seconds (freeze it for screenshots).
 */
export function drawPanel(ctx, scene, side = 0, t = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PANEL_W, PANEL_H);
  ctx.clip();
  paintSky(ctx, scene, t);
  paintGround(ctx, scene);
  const elements = resolveElements(scene, side);
  paintLightPools(ctx, elements);
  for (const el of elements) drawElement(ctx, el, t);
  paintVignette(ctx);
  ctx.restore();
  // Panel frame: quiet gold keyline so the pair reads as two pictures.
  ctx.save();
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.lineWidth = 4;
  rr(ctx, 2, 2, PANEL_W - 4, PANEL_H - 4, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10,12,36,0.65)';
  ctx.lineWidth = 2;
  rr(ctx, 6, 6, PANEL_W - 12, PANEL_H - 12, 11);
  ctx.stroke();
  ctx.restore();
}

export function drawBackdrop(ctx, w, h, t = 0) {
  ctx.save();
  ctx.scale(w / 1280, h / 800);

  ctx.fillStyle = gradV(ctx, 0, 800, [[0, '#15123A'], [0.55, '#4B1D6B'], [1, '#15123A']]);
  ctx.fillRect(0, 0, 1280, 800);

  const leftShade = ctx.createLinearGradient(0, 0, 760, 0);
  leftShade.addColorStop(0, 'rgba(11,7,24,0.92)');
  leftShade.addColorStop(0.58, 'rgba(11,7,24,0.55)');
  leftShade.addColorStop(1, 'rgba(11,7,24,0)');
  ctx.fillStyle = leftShade;
  ctx.fillRect(0, 0, 1280, 800);

  for (let i = 0; i < 118; i++) {
    const rightSide = i >= 24;
    const x = rightSide ? 490 + seeded('title-star-x', i) * 770 : seeded('title-star-left', i) * 465;
    const y = 28 + seeded('title-star-y', i) * 535;
    const twinkle = 0.55 + 0.35 * Math.sin(t * 1.15 + i * 2.7);
    const r = (rightSide ? 0.7 : 0.45) + seeded('title-star-r', i) * (rightSide ? 1.45 : 0.75);
    ctx.globalAlpha = twinkle * (rightSide ? 0.76 : 0.42);
    circ(ctx, x, y, r);
    ctx.fillStyle = rightSide ? '#FFE7A3' : '#C8A9D7';
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  glow(ctx, 870, 288, 290, '#FFB21A', 0.22);
  const moon = ctx.createRadialGradient(815, 220, 22, 870, 288, 214);
  moon.addColorStop(0, '#FFF3C5');
  moon.addColorStop(0.7, '#FFE7A3');
  moon.addColorStop(1, '#E7B85E');
  circ(ctx, 870, 288, 208);
  ctx.fillStyle = moon;
  ctx.fill();

  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 5; i++) {
    const x = 770 + seeded('moon-crater-x', i) * 220;
    const y = 165 + seeded('moon-crater-y', i) * 215;
    ell(ctx, x, y, 10 + seeded('moon-crater-r', i) * 13, 6 + seeded('moon-crater-r2', i) * 9);
    ctx.fillStyle = '#B98543';
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#0B0718';
  ctx.fillRect(0, 680, 1280, 120);
  poly(ctx, [[0, 710], [105, 650], [220, 710], [220, 800], [0, 800]]);
  ctx.fillStyle = '#0B0718';
  ctx.fill();
  roofSlab(ctx, -18, 646, 250, 69, '#15123A', '#4B1D6B');
  poly(ctx, [[195, 718], [320, 656], [455, 718], [455, 800], [195, 800]]);
  ctx.fillStyle = '#0B0718';
  ctx.fill();
  roofSlab(ctx, 180, 652, 290, 72, '#15123A', '#4B1D6B');
  poly(ctx, [[425, 710], [550, 650], [680, 710], [680, 800], [425, 800]]);
  ctx.fillStyle = '#0B0718';
  ctx.fill();
  roofSlab(ctx, 408, 646, 285, 70, '#15123A', '#4B1D6B');
  poly(ctx, [[650, 718], [790, 654], [930, 718], [930, 800], [650, 800]]);
  ctx.fillStyle = '#0B0718';
  ctx.fill();
  roofSlab(ctx, 632, 650, 310, 73, '#15123A', '#4B1D6B');
  poly(ctx, [[900, 712], [1045, 644], [1190, 712], [1190, 800], [900, 800]]);
  ctx.fillStyle = '#0B0718';
  ctx.fill();
  roofSlab(ctx, 878, 640, 320, 78, '#15123A', '#4B1D6B');
  poly(ctx, [[1160, 710], [1240, 666], [1320, 710], [1320, 800], [1160, 800]]);
  ctx.fillStyle = '#0B0718';
  ctx.fill();
  roofSlab(ctx, 1138, 661, 190, 54, '#15123A', '#4B1D6B');

  ctx.fillStyle = '#24133D';
  ctx.beginPath();
  ctx.moveTo(668, 405);
  ctx.bezierCurveTo(610, 374, 590, 322, 623, 302);
  ctx.bezierCurveTo(681, 307, 697, 354, 735, 378);
  ctx.bezierCurveTo(770, 359, 817, 350, 866, 362);
  ctx.bezierCurveTo(905, 370, 934, 385, 970, 383);
  ctx.lineTo(1001, 374);
  ctx.lineTo(1021, 389);
  ctx.lineTo(994, 402);
  ctx.bezierCurveTo(972, 433, 924, 447, 866, 434);
  ctx.bezierCurveTo(804, 422, 735, 424, 668, 405);
  ctx.closePath();
  ctx.fill();

  poly(ctx, [[623, 302], [660, 331], [668, 365], [640, 384], [615, 395], [638, 360], [638, 332]]);
  ctx.fillStyle = '#FF6B1A';
  ctx.fill();
  poly(ctx, [[640, 309], [658, 331], [657, 356]]);
  ctx.fillStyle = '#24133D';
  ctx.fill();

  ctx.fillStyle = '#24133D';
  ctx.beginPath();
  ctx.moveTo(692, 402);
  ctx.bezierCurveTo(650, 388, 630, 365, 622, 342);
  ctx.bezierCurveTo(667, 356, 693, 380, 727, 393);
  ctx.closePath();
  ctx.fill();

  poly(ctx, [[718, 412], [756, 420], [715, 470], [681, 474], [692, 449]]);
  ctx.fillStyle = '#24133D';
  ctx.fill();
  poly(ctx, [[850, 417], [887, 419], [929, 462], [914, 477], [874, 447], [850, 444]]);
  ctx.fillStyle = '#24133D';
  ctx.fill();
  poly(ctx, [[790, 417], [824, 423], [793, 470], [758, 474], [770, 449]]);
  ctx.fillStyle = '#24133D';
  ctx.fill();
  poly(ctx, [[903, 395], [919, 346], [941, 390], [959, 384], [970, 352], [980, 394], [959, 410]]);
  ctx.fillStyle = '#24133D';
  ctx.fill();
  poly(ctx, [[925, 386], [935, 359], [945, 389]]);
  ctx.fillStyle = '#FF6B1A';
  ctx.fill();
  poly(ctx, [[949, 389], [963, 364], [968, 389]]);
  ctx.fillStyle = '#FF6B1A';
  ctx.fill();

  ctx.fillStyle = '#FF6B1A';
  ctx.beginPath();
  ctx.moveTo(724, 365);
  ctx.bezierCurveTo(769, 344, 815, 349, 854, 363);
  ctx.bezierCurveTo(811, 361, 769, 378, 741, 397);
  ctx.closePath();
  ctx.fill();

  ell(ctx, 985, 390, 14, 8);
  ctx.fillStyle = '#FFE7A3';
  ctx.fill();
  circ(ctx, 994, 384, 2.5);
  ctx.fillStyle = '#15123A';
  ctx.fill();

  line(ctx, 985, 394, 1040, 509, '#3A2048', 8);
  line(ctx, 985, 394, 1040, 509, '#FFB21A', 3);
  line(ctx, 1040, 508, 1040, 523, '#FFE7A3', 3);
  glow(ctx, 1040, 545, 42, '#FFB21A', 0.52);
  rr(ctx, 1024, 525, 32, 38, 5);
  ctx.fillStyle = '#FFB21A';
  ctx.fill();
  rr(ctx, 1029, 530, 22, 28, 3);
  ctx.fillStyle = '#FFE7A3';
  ctx.fill();
  line(ctx, 1029, 525, 1051, 525, '#4B1D6B', 3);
  line(ctx, 1030, 564, 1050, 564, '#4B1D6B', 3);

  for (let i = 0; i < 15; i++) {
    const x = 42 + i * 83 + seeded('window-x', i) * 22;
    const y = 738 + seeded('window-y', i) * 37;
    rr(ctx, x, y, 11, 19, 2);
    ctx.fillStyle = alpha('#FFB21A', 0.65 + seeded('window-light', i) * 0.3);
    ctx.fill();
    if (i % 3 === 0) glow(ctx, x + 5, y + 9, 19, '#FFB21A', 0.12);
  }

  const sway = Math.sin(t * 0.55) * 5;
  ctx.strokeStyle = '#4B1D6B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(430, 675);
  ctx.quadraticCurveTo(790, 750 + sway, 1180, 678);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const x = 430 + 750 * u;
    const y = 675 + 75 * 4 * u * (1 - u) + sway * Math.sin(u * Math.PI);
    glow(ctx, x, y + 9, 22, '#FFB21A', 0.2);
    circ(ctx, x, y + 9, 5);
    ctx.fillStyle = '#FFB21A';
    ctx.fill();
    line(ctx, x, y - 2, x, y + 4, '#FFE7A3', 2);
  }

  glow(ctx, 1104, 485, 70, '#FFB21A', 0.12);
  circ(ctx, 1104, 485, 7);
  ctx.fillStyle = alpha('#FFE7A3', 0.45);
  ctx.fill();

  const vignette = ctx.createRadialGradient(650, 360, 250, 650, 400, 900);
  vignette.addColorStop(0, 'rgba(11,7,24,0)');
  vignette.addColorStop(1, 'rgba(11,7,24,0.48)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 1280, 800);

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
