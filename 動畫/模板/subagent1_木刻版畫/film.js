// 木刻版畫（套色 linocut）模板：阿哲與作息石
// 規則：
//   紙：米色紙，所有「白」都是沒上墨的紙。墨色：黑(key)、靛藍、朱紅、赭黃，四版套印，用 multiply 疊到紙上。
//   光：月光固定從畫面右上來。亮面 → 深色物體邊上刻出白色邊光；暗面 → 淺色物體上刻黑色排線；
//       每個形體的黑輪廓往左下多壓一點（陰影側線條較粗）。
//   刀痕：所有線都是兩頭尖的刀痕（gouge / ribbon），沒有均勻粗細的電腦線。
//   動作：一拍二（12 張/秒），紋理每兩格換一次版（像每格重印）。
// 可重用函式：drawAzhe（角色）、drawBoulder（石頭）、drawHideRock、drawSubtitle、drawTitleCard、
//   背景 drawSkyLayer / drawGroundLayer、camera 與 composite。

export const duration = 8;
const W = 1920, H = 1080, FPS = 24;
const C = { k: '#1e1b21', ind: '#2d4268', red: '#c53d27', och: '#e3a83f', w: '#ffffff' };
const PAPER = '#eee3c9';
const MOON = { x: 1420, y: 300, r: 92 };   // 光源（夜＝月，日＝太陽），光的方向規則都從右上來
const SCENE = { night: true };              // 換成 false 就是白天版的天空（紙白天＋黑刻線＋赭黃太陽）
const SHW = 3.2;           // 陰影側加粗（世界單位）
const REG = [1.8, -1.3];   // 套色版位移（世界單位）
let Z = 1;                 // 目前鏡頭縮放（給線寬換算用）

// ---------- 小工具 ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const eOut = u => { u = clamp(u); return 1 - (1 - u) ** 3; };
const eIn = u => { u = clamp(u); return u ** 3; };
const eBack = (u, k = 1.8) => { u = clamp(u); const c = k + 1; return 1 + c * (u - 1) ** 3 + k * (u - 1) ** 2; };
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; }
function mk(w, h) { const c = new OffscreenCanvas(Math.ceil(w), Math.ceil(h)); return [c, c.getContext('2d')]; }

function smoothClosed(ctx, P, k = 1) {
  const n = P.length; ctx.moveTo(P[0][0], P[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6 * k, p1[1] + (p2[1] - p0[1]) / 6 * k, p2[0] - (p3[0] - p1[0]) / 6 * k, p2[1] - (p3[1] - p1[1]) / 6 * k, p2[0], p2[1]);
  }
  ctx.closePath();
}
function smoothOpen(ctx, P, move = true) {
  const n = P.length; if (move) ctx.moveTo(P[0][0], P[0][1]);
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, n - 1)];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
}
// 刀痕帶：沿折線、寬度函式 wf(u) 是半寬
function ribbon(ctx, P, wf, color) {
  const n = P.length; if (n < 2) return; const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, n - 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = wf(i / (n - 1)); L.push([P[i][0] - dy * w, P[i][1] + dx * w]); R.push([P[i][0] + dy * w, P[i][1] - dx * w]);
  }
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  for (const p of L) ctx.lineTo(p[0], p[1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function smoothPts(P, per = 6) { // Catmull-Rom 取樣，讓少數控制點變平滑
  const out = [], n = P.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, n - 1)];
    for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); }
  }
  out.push(P[n - 1]); return out;
}
const lens = (w, p = 0.7) => u => w * Math.pow(Math.max(0, Math.sin(Math.PI * u)), p);
const taper = (w0, w1) => u => lerp(w0, w1, u);
function gouge(ctx, x1, y1, x2, y2, w, color, bend = 0) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx + nx * (w + bend), my + ny * (w + bend), x2, y2);
  ctx.quadraticCurveTo(mx - nx * (w - bend), my - ny * (w - bend), x1, y1);
  ctx.fillStyle = color; ctx.fill();
}
function arcPts(cx, cy, r, a0, a1, n, wob = 0, seed = 0) {
  const P = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), rr = r + wob * vnoise(seed + i * 0.35); P.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return P;
}
// 螢幕向量 → 目前座標系的區域向量
function toLocal(ctx, dx, dy) { const m = ctx.getTransform().inverse(); return [m.a * dx + m.c * dy, m.b * dx + m.d * dy]; }
function litDir(ctx) { const v = toLocal(ctx, 1, -1); const d = Math.hypot(v[0], v[1]) || 1; return [v[0] / d, v[1] / d]; }
// 有陰影側加粗的形體：path(c) 要自己 beginPath
function inked(ctx, path, fill, lw = 5) {
  const [ox, oy] = toLocal(ctx, -SHW * Z, SHW * Z);
  ctx.save(); ctx.translate(ox, oy); path(ctx); ctx.fillStyle = C.k; ctx.fill(); ctx.restore();
  path(ctx); ctx.fillStyle = C.w; ctx.fill();
  if (fill && fill !== C.w) { const [rx, ry] = toLocal(ctx, REG[0] * Z, REG[1] * Z); ctx.save(); ctx.translate(rx, ry); path(ctx); ctx.fillStyle = fill; ctx.fill(); ctx.restore(); }
  if (lw > 0) { path(ctx); ctx.lineWidth = lw; ctx.strokeStyle = C.k; ctx.lineJoin = 'round'; ctx.stroke(); }
}
// 深色形體的白色邊光（刻刀刻出）
function rim(ctx, path, width, dash = [160, 8, 60, 6, 220, 10]) {
  const L = litDir(ctx);
  ctx.save(); path(ctx); ctx.clip();
  ctx.translate(-L[0] * width * 0.5, -L[1] * width * 0.5);
  path(ctx); ctx.setLineDash(dash); ctx.lineWidth = width; ctx.strokeStyle = C.w; ctx.lineCap = 'butt'; ctx.stroke();
  ctx.restore();
}
// 暗面排線：在形體內、背光那一側刻黑線（或白線）
function hatch(ctx, path, cx, cy, rad, opt = {}) {
  const L = litDir(ctx); const col = opt.color || C.k, gap = opt.gap || 8, w = opt.w || 2.6, ang = opt.ang ?? 1.05, start = opt.start ?? -0.1, seed = opt.seed || 1;
  ctx.save(); path(ctx); ctx.clip();
  const R = rng(seed); const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  for (let k = -rad; k <= rad; k += gap) {
    for (let j = -rad; j < rad; j += 18 + R() * 16) {
      const len = 14 + R() * 22; const px = cx + nx * k + dx * j, py = cy + ny * k + dy * j;
      const dark = (opt.lit ? 1 : -1) * ((px - cx) * L[0] + (py - cy) * L[1]) / rad; // >0 = 背光側（lit:true 時反過來）
      if (dark < start + R() * 0.25) continue;
      const ww = w * clamp(0.5 + dark * 1.2, 0.4, 1.6);
      gouge(ctx, px, py, px + dx * len, py + dy * len, ww, col);
    }
  }
  ctx.restore();
}

// ---------- 地形 ----------
function groundY(x) {
  let y = 776 + 6 * Math.sin(x * 0.011) + 3 * Math.sin(x * 0.037 + 1);
  if (x > 1240) { const d = x - 1240; y += 0.30 * d + 0.00012 * d * d; }
  if (x < 430) { const d = 430 - x; y += 0.22 * d + 0.0002 * d * d; }
  return y;
}
function ridge(x, base, amp, seed) {
  let y = 0, f = 0.0021, a = 1;
  for (let o = 0; o < 4; o++) { y += Math.abs(vnoise(x * f + seed * 7.1 + o * 13)) * a; f *= 2.1; a *= 0.48; }
  return base - amp * y;
}

// ---------- 背景：天空遠景層 ----------
function drawSkyLayer(g, sc = SCENE) {
  const ink = sc.night ? C.w : C.k; // 刻在天空上的線：夜是刻掉（白），日是留墨（黑）
  g.fillStyle = sc.night ? C.k : C.w; g.fillRect(-1500, -1500, 5000, 4000);
  const R = rng(11), mx = MOON.x, my = MOON.y, mr = MOON.r;
  // 月暈：一圈圈刻掉的同心刀痕
  // 天空：橫向刀痕，越近地平線越密（越亮），上方保留大片黑
  for (let y = -900; y < 820; y += 11) {
    const hk = clamp((y + 100) / 820, 0, 1);
    for (let x = -1500; x < 3500;) {
      const len = 20 + R() * 120 * (0.4 + hk);
      const dm = Math.hypot(x + len / 2 - mx, y - my);
      const p = 0.04 + Math.pow(hk, 2.2) * 0.75;
      if (R() < (sc.night ? p : 0.05 + (1 - hk) * 0.25) && dm > mr + 320 + R() * 80) ribbon(g, [[x, y], [x + len * 0.5, y + vnoise(x * 0.01 + y) * 2], [x + len, y]], lens((0.8 + hk * 2.2 * R() + 0.4) * (sc.night ? 1 : 0.6)), ink);
      x += len + 8 + R() * 50 * (1.4 - hk);
    }
  }
  for (let r = mr + 22, ring = 0; r < mr + 360; ring++) {
    const w = Math.max(1.1, 7.5 * Math.exp(-(r - mr) / 190));
    const sparse = clamp((r - mr) / 380, 0, 0.9);
    let a = R() * Math.PI * 2; const end = a + Math.PI * 2;
    while (a < end) {
      const len = (60 + R() * 260) * (1 - sparse * 0.5), da = len / r;
      const n = Math.max(5, Math.floor(len / 14));
      ribbon(g, arcPts(mx, my, r, a, Math.min(a + da, end), n, 1.6, ring * 5 + a), lens(w * (0.6 + R() * 0.6) * (sc.night ? 1 : 0.45)), ink);
      a += da + (10 + R() * 40 + sparse * 260 * R()) / r;
    }
    r += 12 + (r - mr) * 0.03 + R() * 3;
  }
  // 月亮：白紙挖出 + 赭黃套色 + 黑色坑（白天：太陽＝赭黃圓＋黑色放射刀痕）
  if (!sc.night) {
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r0 = mr + 18, r1 = mr + (i % 2 ? 50 : 80); gouge(g, mx + Math.cos(a) * r0, my + Math.sin(a) * r0, mx + Math.cos(a) * r1, my + Math.sin(a) * r1, 5, C.k); }
    g.beginPath(); g.arc(mx - 3, my + 3, mr + 4, 0, 7); g.fillStyle = C.k; g.fill();
    g.beginPath(); g.arc(mx + REG[0] * 2, my + REG[1] * 2, mr, 0, 7); g.fillStyle = C.och; g.fill();
    for (let i = 0; i < 4; i++) ribbon(g, arcPts(mx + 6, my - 4, mr * (0.5 + i * 0.12), -1.35, -0.05, 14), lens(2), C.w);
  } else {
  g.beginPath(); g.arc(mx, my, mr + 6, 0, 7); g.fillStyle = C.k; g.fill();
  g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fillStyle = C.w; g.fill();
  g.save(); g.beginPath(); g.arc(mx, my, mr, 0, 7); g.clip();
  g.beginPath(); g.arc(mx + REG[0] * 2, my + REG[1] * 2, mr - 3, 0, 7); g.fillStyle = C.och; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
  // 亮面刻白弧
  for (let i = 0; i < 4; i++) ribbon(g, arcPts(mx + 6, my - 4, mr * (0.62 + i * 0.09), -1.35, -0.05, 14), lens(1.8), C.w);
  const RR = rng(5);
  for (const [dx, dy, r] of [[-30, 26, 9], [12, 40, 5], [-48, -6, 6], [28, 6, 4], [-14, -34, 5], [44, 34, 3]]) {
    ribbon(g, arcPts(mx + dx, my + dy, r, 2.2, 4.0, 6), lens(1.1 + r * 0.06), C.k);
    ribbon(g, arcPts(mx + dx, my + dy, r, -0.9, 0.9, 6), lens(0.9), C.w);
  }
  // 暗面排線（左下）
  for (let i = 0; i < 10; i++) { const y = my - 20 + i * 11; gouge(g, mx - mr, y + 14, mx - mr + 30 + i * 2, y + 30, 2.2, C.k); }
  g.restore();
  }

  // 遠山一（靛藍，亮面刻白層線）
  const xs = []; for (let x = -1400; x <= 3400; x += 8) xs.push(x);
  const r1 = x => ridge(x, 700, 210, 1);
  g.beginPath(); g.moveTo(-1400, 1600); for (const x of xs) g.lineTo(x, r1(x)); g.lineTo(3400, 1600); g.closePath();
  g.fillStyle = C.ind; g.fill();
  g.save(); g.clip();
  const Rm = rng(21);
  for (let k = 1; k < 22; k++) {
    for (let x = -1400; x < 3400;) {
      const len = 30 + Rm() * 120, n = Math.max(4, Math.floor(len / 10)); const P = [];
      for (let i = 0; i <= n; i++) { const xx = x + len * i / n; P.push([xx, r1(xx) + k * (8 + k * 0.5) + vnoise(xx * 0.01 + k) * 3]); }
      const sl = (r1(x + len) - r1(x)) / len; // >0 往右下 = 面向月光
      if (sl > 0.02 || Rm() < 0.12) ribbon(g, P, lens(Math.max(0.8, 2.8 - k * 0.04) * (sl > 0 ? 1.2 : 0.6)), C.w);
      x += len + 6 + Rm() * 30;
    }
  }
  g.restore();
  // 遠山二（較近，背光面黑排線，亮面刻白稜線）
  const r2 = x => ridge(x, 800, 175, 4);
  g.beginPath(); g.moveTo(-1400, 1600); for (const x of xs) g.lineTo(x, r2(x)); g.lineTo(3400, 1600); g.closePath();
  g.fillStyle = C.ind; g.fill(); g.strokeStyle = C.k; g.lineWidth = 3; g.stroke();
  g.save(); g.clip();
  for (let x = -1400; x < 3400; x += 7) {
    const sl = (r2(x + 6) - r2(x - 6)) / 12, y = r2(x);
    if (sl < -0.08) { const len = 24 + Rm() * 60; gouge(g, x, y + 4, x - len * 0.45, y + len, 2.4 + Rm(), C.k); }
    else if (sl > 0.08 && Rm() < 0.8) { const len = 10 + Rm() * 26; gouge(g, x, y + 3, x + len * 0.2, y + 3 + len, 1.8, C.w); }
  }
  // 稜線白光
  for (let x = -1400; x < 3400; x += 40) {
    const P = []; for (let i = 0; i <= 8; i++) { const xx = x + i * 5; P.push([xx, r2(xx) + 4]); }
    const sl = (r2(x + 40) - r2(x)) / 40; if (sl > 0.05) ribbon(g, P, lens(2.4), C.w);
  }
  g.restore();
  // 雲海：白紙＋黑色捲雲線（北齋式）
  const top = x => 806 + 8 * Math.sin(x * 0.013) + 5 * Math.sin(x * 0.041 + 2);
  g.beginPath(); g.moveTo(-1400, 1700);
  for (let x = -1400; x <= 3400; x += 10) g.lineTo(x, top(x) - Math.abs(Math.sin(x * 0.028)) * 10);
  g.lineTo(3400, 1700); g.closePath(); g.fillStyle = C.w; g.fill();
  g.lineWidth = 4; g.strokeStyle = C.k; g.stroke();
  g.save(); g.clip();
  const Rc = rng(31);
  for (let row = 0; row < 22; row++) {
    const y0 = 820 + row * 26 + row * row * 0.8, sc = 26 + row * 4;
    for (let x = -1400 + (row % 2) * sc * 0.5; x < 3400; x += sc * (1.6 + Rc() * 0.8)) {
      const P = arcPts(x, y0 + vnoise(x * 0.01 + row) * 6, sc * 0.55, Math.PI * 1.05, Math.PI * 1.95, 10);
      ribbon(g, P, lens(1.4 + row * 0.08), C.k);
      if (Rc() < 0.5) { const P2 = arcPts(x + sc * 0.1, y0 + 6, sc * 0.3, Math.PI * 1.1, Math.PI * 1.85, 7); ribbon(g, P2, lens(1.0 + row * 0.05), C.k); }
    }
  }
  // 雲海靛藍淡影（下方）
  { const gr = g.createLinearGradient(0, 830, 0, 1060); gr.addColorStop(0, 'rgba(45,66,104,0)'); gr.addColorStop(1, 'rgba(45,66,104,0.4)'); g.fillStyle = gr; g.fillRect(-1400, 830, 4800, 900); }
  g.restore();
}

// ---------- 背景：山頂地面層 ----------
function drawGroundLayer(g) {
  const xs = []; for (let x = -1400; x <= 3400; x += 6) xs.push(x);
  const path = c => { c.beginPath(); c.moveTo(-1400, 2200); for (const x of xs) c.lineTo(x, groundY(x)); c.lineTo(3400, 2200); c.closePath(); };
  // 輪廓壓黑
  g.save(); g.translate(0, -5); path(g); g.fillStyle = C.k; g.fill(); g.restore();
  path(g); g.fillStyle = C.ind; g.fill();
  g.save(); path(g); g.clip();
  const R = rng(41);
  // 下方黑色刀痕（越往下越密）
  for (let i = 0; i < 5200; i++) {
    const x = -600 + R() * 3200, gy = groundY(x), y = gy + 16 + Math.pow(R(), 0.8) * 520;
    const depth = clamp((y - gy) / 170, 0, 1);
    if (R() > depth * 0.9 + 0.2) continue;
    const len = 12 + R() * 30;
    gouge(g, x, y, x - len * 0.85, y + len * 0.3, 2 + depth * 3.2, C.k);
  }
  // 地表白色草痕（受光）
  for (let x = -600; x < 2700; x += 5 + R() * 6) {
    const gy = groundY(x), sl = (groundY(x + 5) - groundY(x - 5)) / 10;
    const lit = clamp(0.45 + sl * 1.4, 0.15, 1);
    if (R() > lit) continue;
    const y = gy + 6 + R() * 34 * (1 - lit * 0.4), len = 7 + R() * 16;
    gouge(g, x, y + len, x + 3 + R() * 6, y, 1.4 + lit * 1.6, C.w);
  }
  // 頂緣邊光
  for (let x = -600; x < 2700; x += 50) {
    const P = []; for (let i = 0; i <= 10; i++) { const xx = x + i * 5; P.push([xx, groundY(xx) + 5]); }
    const sl = (groundY(x + 50) - groundY(x)) / 50;
    ribbon(g, P, lens(1.6 + clamp(sl * 6, 0, 2.4)), C.w);
  }
  // 石頭每晚滾下去的軌跡（溝）
  const rut = []; for (let i = 0; i <= 40; i++) { const u = i / 40, x = lerp(1080, 2100, u); rut.push([x, groundY(x) + 10 + u * 34]); }
  for (const off of [-16, 16]) {
    const P = rut.map(([x, y], i) => [x, y + off * (0.5 + i / 60)]);
    ribbon(g, P, u => 3.4 * Math.sin(Math.PI * Math.min(1, u * 1.4)) + 0.5, C.k);
    ribbon(g, P.map(([x, y]) => [x, y + 4]), u => 1.6 * Math.sin(Math.PI * Math.min(1, u * 1.4)), C.w);
  }
  // 小石子
  for (let i = 0; i < 26; i++) {
    const x = 300 + R() * 1700, y = groundY(x) + 14 + R() * 120, r = 4 + R() * 7;
    g.beginPath(); g.ellipse(x - 1.5, y + 1.5, r + 2, r * 0.6 + 2, 0, 0, 7); g.fillStyle = C.k; g.fill();
    g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, 7); g.fillStyle = C.w; g.fill();
    gouge(g, x - r * 0.8, y + r * 0.2, x + r * 0.2, y + r * 0.5, 1.6, C.k);
  }
  g.restore();
}

// ---------- 天空動態：星星、薄雲 ----------
function drawStars(ctx, tq) {
  const R = rng(77);
  for (let i = 0; i < 70; i++) {
    const x = -200 + R() * 2400, y = -100 + R() * 760, ph = R() * 6.28, sp = 1.5 + R() * 3, big = R();
    if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 60) continue;
    const tw = 0.55 + 0.45 * Math.sin(tq * sp + ph), L = (big > 0.85 ? 18 : 8) * (0.6 + tw * 0.6);
    gouge(ctx, x - L, y, x + L, y, big > 0.85 ? 3 : 2, C.w);
    gouge(ctx, x, y - L * 0.8, x, y + L * 0.8, big > 0.85 ? 3 : 2, C.w);
    ctx.beginPath(); ctx.arc(x, y, big > 0.85 ? 3 : 1.6, 0, 7); ctx.fillStyle = C.w; ctx.fill();
  }
}
function drawWisps(ctx, tq, col = C.w) {
  const list = [[1180, 330, 1.0], [520, 190, 0.8], [1700, 470, 0.7]];
  list.forEach(([x0, y0, s], j) => {
    const x = x0 + tq * (9 + j * 4) - 40, R = rng(90 + j);
    for (let i = 0; i < 6; i++) {
      const xx = x + (R() - 0.5) * 120 * s, yy = y0 + i * 9 * s, len = (120 + R() * 220) * s;
      ribbon(ctx, [[xx, yy], [xx + len * 0.5, yy - 3], [xx + len, yy + 1]].flatMap((p, k, a) => k < a.length - 1 ? [p, [(p[0] + a[k + 1][0]) / 2, (p[1] + a[k + 1][1]) / 2]] : [p]), lens(2.2 * s + R() * 1.6), col);
    }
  });
}

// ---------- 石頭（作息） ----------
// opt: x,y = 底部接地點；r 半徑；rot 旋轉（弧度）；texts 兩行字；tq 時間
function drawBoulder(ctx, o) {
  const { x, y, r } = o, rot = o.rot || 0, cx = x, cy = y - r * 0.96;
  const R = rng(o.seed || 7);
  const pts = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + rot; const rr = r * (1 + 0.05 * vnoise(i * 1.7 + 3)); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.94]); }
  const path = c => { c.beginPath(); smoothClosed(c, pts); };
  // 接地陰影
  ctx.beginPath(); ctx.ellipse(cx - r * 0.12, y + 4, r * 1.05, r * 0.16, 0, 0, 7); ctx.fillStyle = C.k; ctx.fill();
  inked(ctx, path, C.w, 6);
  // 球面新月排線：圓心往光的方向偏，弧只留在暗面
  ctx.save(); path(ctx); ctx.clip();
  const L = litDir(ctx), ox = cx + L[0] * r * 0.42, oy = cy + L[1] * r * 0.42;
  for (let k = 0; k < 17; k++) {
    const rr = r * (0.86 + k * 0.055);
    const base = Math.atan2(-L[1], -L[0]), spread = 0.35 + k * 0.07;
    let a = base - spread - R() * 0.2;
    while (a < base + spread) { const da = 0.12 + R() * 0.35; ribbon(ctx, arcPts(ox, oy, rr, a, a + da, 7, 1.2, k + a), lens(1.2 + k * 0.17), C.k); a += da + 0.04 + R() * 0.08; }
  }
  // 裂紋與刻點（跟著石頭轉）
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  const cracks = [[[-0.62, -0.35], [-0.45, -0.28], [-0.4, -0.12], [-0.25, -0.06]], [[0.5, 0.42], [0.36, 0.5], [0.3, 0.66]], [[0.1, -0.86], [0.16, -0.7], [0.08, -0.6]]];
  for (const cr of cracks) ribbon(ctx, cr.map(([a, b]) => [a * r, b * r]), lens(2.4), C.k);
  for (let i = 0; i < 30; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r * 0.9; gouge(ctx, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * d + 6, Math.sin(a) * d + 3, 1.5, C.k); }
  // 字：紅漆填的摩崖刻字
  const fs = r * 0.33; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${fs}px "Noto Sans CJK TC"`;
  const lines = o.texts || ['11 點睡', '7 點起'];
  lines.forEach((s, i) => {
    const ty = (i === 0 ? -0.2 : 0.24) * r, tx = (i === 0 ? -0.02 : 0.04) * r;
    ctx.fillStyle = C.k; ctx.fillText(s, tx - 2.5, ty + 2.5);
    ctx.fillStyle = C.red; ctx.fillText(s, tx, ty);
  });
  ctx.restore();
  ctx.restore();
}

// ---------- 躲藏用的小岩 ----------
function drawHideRock(ctx, o) {
  const { x, y, w, h } = o;
  const pts = [[x - w * 0.5, y], [x - w * 0.46, y - h * 0.55], [x - w * 0.25, y - h * 0.92], [x + w * 0.05, y - h], [x + w * 0.32, y - h * 0.82], [x + w * 0.5, y - h * 0.4], [x + w * 0.52, y]];
  const path = c => { c.beginPath(); smoothClosed(c, pts, 0.8); };
  ctx.beginPath(); ctx.ellipse(x - w * 0.06, y + 2, w * 0.58, h * 0.12, 0, 0, 7); ctx.fillStyle = C.k; ctx.fill();
  inked(ctx, path, C.ind, 5);
  hatch(ctx, path, x, y - h * 0.5, w * 0.6, { gap: 9, w: 3, start: -0.2, seed: 3 });
  rim(ctx, path, 7);
  // 面的分割刀痕
  ribbon(ctx, [[x - w * 0.1, y - h * 0.95], [x - w * 0.02, y - h * 0.6], [x + w * 0.12, y - h * 0.3], [x + w * 0.1, y]], lens(3), C.k);
  ribbon(ctx, [[x + w * 0.02, y - h * 0.88], [x + w * 0.1, y - h * 0.6], [x + w * 0.24, y - h * 0.35]], lens(2.2), C.w);
}

// ---------- 角色骨架 ----------
function ik2(a, b, l1, l2, bend) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); const mx = l1 + l2 - 0.5;
  if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
  const aa = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - aa * aa)), ux = dx / d, uy = dy / d;
  return [a[0] + ux * aa - uy * h * bend, a[1] + uy * aa + ux * h * bend];
}
function rig(p) {
  const cr = p.crouch || 0, lean = (p.lean || 0) + cr * 0.32;
  const hip = [-cr * 18 + (p.hipDx || 0), -(146 - cr * 74) + (p.bob || 0)];
  const up = [Math.sin(lean), -Math.cos(lean)], fw = [Math.cos(lean), Math.sin(lean)];
  const sh = [hip[0] + up[0] * 90, hip[1] + up[1] * 90 - (p.breath || 0)];
  const neck = [sh[0] + up[0] * 12, sh[1] + up[1] * 12];
  const ht = lean + (p.headTilt || 0), hu = [Math.sin(ht), -Math.cos(ht)];
  const head = [neck[0] + hu[0] * 44 + (p.headDx || 0), neck[1] + hu[1] * 44 + (p.headDy || 0)];
  const fF = p.footF || [12, -10], fB = p.footB || [-12, -10];
  const hipF = [hip[0] + 6, hip[1]], hipB = [hip[0] - 8, hip[1]];
  const kF = ik2(hipF, fF, 72, 70, -1), kB = ik2(hipB, fB, 72, 70, -1);
  const shF = [sh[0] + fw[0] * 8 + 2, sh[1] + fw[1] * 8 + 4], shB = [sh[0] - fw[0] * 12, sh[1] - fw[1] * 12 + 2];
  const hF = p.handF || [shF[0] + 6, shF[1] + 94], hB = p.handB || [shB[0] - 4, shB[1] + 94];
  const eF = ik2(shF, hF, 51, 49, p.elbowF ?? 1), eB = ik2(shB, hB, 51, 49, p.elbowB ?? 1);
  return { lean, hip, sh, neck, head, ht, fF, fB, hipF, hipB, kF, kB, shF, shB, hF, hB, eF, eB, up, fw };
}
// 角色局部座標 → 世界座標
function toWorld(P, v) { return [P.x + v[0] * P.s * P.facing, P.y + v[1] * P.s]; }

function tube(ctx, pts, w, col, lw = 5) {
  const path = () => { ctx.beginPath(); smoothOpen(ctx, pts); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const [ox, oy] = toLocal(ctx, -SHW * Z, SHW * Z);
  ctx.save(); ctx.translate(ox, oy); path(); ctx.strokeStyle = C.k; ctx.lineWidth = w + lw * 2; ctx.stroke(); ctx.restore();
  path(); ctx.strokeStyle = C.k; ctx.lineWidth = w + lw * 2; ctx.stroke();
  path(); ctx.strokeStyle = C.w; ctx.lineWidth = w; ctx.stroke();
  if (col !== C.w) { const [rx, ry] = toLocal(ctx, REG[0] * Z, REG[1] * Z); ctx.save(); ctx.translate(rx, ry); path(); ctx.strokeStyle = col; ctx.lineWidth = w - 1; ctx.stroke(); ctx.restore(); }
  if (col === C.k) { const L = litDir(ctx); ctx.save(); ctx.translate(L[0] * (w / 2 - 4), L[1] * (w / 2 - 4)); ctx.beginPath(); smoothOpen(ctx, pts.slice(0, 2).concat([[lerp(pts[1][0], pts[2][0], 0.8), lerp(pts[1][1], pts[2][1], 0.8)]])); ctx.setLineDash([90, 10, 30, 8]); ctx.strokeStyle = C.w; ctx.lineWidth = 3.2; ctx.lineCap = 'butt'; ctx.stroke(); ctx.restore(); }
}
function stripes(ctx, pts, w) { // 睡褲直條紋
  for (const off of [-0.26, 0.2]) {
    const P = pts.map((p, i) => { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; return [p[0] - dy / d * w * off, p[1] + dx / d * w * off]; });
    ctx.beginPath(); smoothOpen(ctx, P); ctx.setLineDash([14, 6]); ctx.strokeStyle = C.w; ctx.lineWidth = 2.6; ctx.stroke(); ctx.setLineDash([]);
  }
}
function legShade(ctx, pts, w) { // 淺色褲子背光側的刻線
  const L = litDir(ctx);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], n = 5;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, x = lerp(a[0], b[0], u) - L[0] * w * 0.3, y = lerp(a[1], b[1], u) - L[1] * w * 0.3;
      gouge(ctx, x - L[0] * 6, y - L[1] * 6 - 5, x + 2, y + 6, 2.2, C.k);
    }
  }
}
function hand(ctx, p, r = 10) { inked(ctx, c => { c.beginPath(); c.ellipse(p[0], p[1], r, r * 0.9, 0, 0, 7); }, C.w, 4); }
function shoe(ctx, a, day) {
  const [x, y] = a;
  if (day) {
    inked(ctx, c => { c.beginPath(); smoothClosed(c, [[x - 13, y - 4], [x + 4, y - 9], [x + 20, y + 1], [x + 27, y + 9], [x - 14, y + 10]], 0.7); }, C.k, 4);
    ribbon(ctx, [[x - 13, y + 6], [x + 26, y + 6]], lens(2), C.w);
    for (let i = 0; i < 3; i++) gouge(ctx, x + 1 + i * 5, y - 5 + i * 2.5, x + 4 + i * 5, y - 2 + i * 2.5, 1.6, C.w);
  } else {
    inked(ctx, c => { c.beginPath(); smoothClosed(c, [[x - 14, y + 2], [x + 2, y - 3], [x + 24, y + 3], [x + 28, y + 10], [x - 15, y + 10]], 0.7); }, C.ind, 4);
    ribbon(ctx, [[x - 2, y - 1], [x + 8, y + 4], [x + 18, y + 2]], lens(2.2), C.w);
  }
}
function torsoPts(R, day, br) {
  const f = R.fw, u = R.up, sh = R.sh, hp = R.hip, mid = [(sh[0] + hp[0]) / 2, (sh[1] + hp[1]) / 2];
  const P = (b, fx, ux) => [b[0] + f[0] * fx + u[0] * ux, b[1] + f[1] * fx + u[1] * ux];
  const hunch = day ? 0 : 7;
  return [P(sh, -32 - hunch * 0.5, -4 + hunch * 0.6), P(sh, -2, 9), P(sh, 30, -4), P(mid, 33 + br, 2), P(hp, 34, -14), P(hp, 36, 4), P(hp, -36, 4), P(hp, -35, 14), P(mid, -36 - hunch, 4)];
}

// ---------- 頭 ----------
function drawHead(ctx, R, P) {
  const day = P.mode === 'day', e = P.expr || {}, t = P.tq;
  ctx.save(); ctx.translate(R.head[0], R.head[1]); ctx.rotate(R.ht * 0.6);
  // 呆毛（兩人共有的記號）
  const sway = (P.tuft || 0) + Math.sin(t * 3.1) * 0.06;
  const base = [[-6, -52], [-9, -70], [-3, -86], [9, -92], [20, -86], [22, -76]];
  const tuftP = base.map(([x, y], i) => { const u = i / (base.length - 1), a = sway * u * 1.4, dx = x + 6, dy = y + 52; return [-6 + dx * Math.cos(a) - dy * Math.sin(a), -52 + dx * Math.sin(a) + dy * Math.cos(a)]; });
  const tuftS = smoothPts(tuftP, 5);
  ribbon(ctx, tuftS.map(([x, y]) => [x - 2, y + 2]), taper(7, 0.5), C.k);
  // 臉
  const face = [[0, -47], [32, -36], [44, -12], [42, 14], [28, 40], [4, 46], [-24, 36], [-42, 12], [-46, -14], [-32, -40]];
  const fpath = c => { c.beginPath(); smoothClosed(c, face); };
  inked(ctx, fpath, C.w, 5);
  ctx.save(); fpath(ctx); ctx.clip();
  // 臉的暗面（後側、下側）排線
  const L = litDir(ctx);
  for (let i = 0; i < 9; i++) { const yy = -6 + i * 6; gouge(ctx, -44, yy, -30 + (day ? 0 : 10) + i * 0.5, yy + 10, day ? 1.6 : 2.4, C.k); }
  // 手機光（下方赭黃）／手電筒光（前方赭黃）
  const beam = P.beamLit || 0, glow = (P.phoneGlow || 0) * (1 - 0.75 * beam);
  if (glow > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.2 * glow; ctx.fillStyle = C.och; ctx.beginPath(); ctx.ellipse(18, 52, 60, 34, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 0.12 * glow; ctx.beginPath(); ctx.ellipse(18, 62, 80, 56, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (beam > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.1 * beam; ctx.fillStyle = C.och; ctx.fillRect(-10, -60, 80, 120); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  // 頭髮
  const hair = day
    ? [[46, -22], [34, -16], [30, -27], [20, -15], [14, -28], [4, -17], [-6, -29], [-16, -14], [-30, -6], [-40, 8], [-48, -6], [-49, -26], [-38, -46], [-14, -58], [14, -58], [34, -48], [46, -36]]
    : [[48, -18], [36, -10], [32, -24], [22, -8], [14, -26], [6, -12], [-4, -28], [-16, -10], [-30, 0], [-38, 18], [-46, 4], [-58, 2], [-52, -16], [-62, -28], [-46, -40], [-46, -56], [-26, -58], [-16, -70], [0, -60], [18, -68], [26, -54], [44, -52], [42, -40], [54, -34]];
  ctx.save(); ctx.translate(...toLocal(ctx, -SHW * Z, SHW * Z)); ctx.beginPath(); smoothClosed(ctx, hair, day ? 0.55 : 0.35); ctx.fillStyle = C.k; ctx.fill(); ctx.restore();
  ctx.beginPath(); smoothClosed(ctx, hair, day ? 0.55 : 0.35); ctx.fillStyle = C.k; ctx.fill();
  // 頭髮亮面刻線
  const hp = c => { c.beginPath(); smoothClosed(c, hair, day ? 0.55 : 0.35); };
  ctx.save(); hp(ctx); ctx.clip();
  const hl = day ? [[-30, -40, 6, -20], [-18, -48, 14, -22], [-4, -52, 24, -30], [8, -52, 34, -36]] : [[-34, -36, -4, -14], [-24, -50, 8, -22], [-8, -56, 22, -30], [-44, -16, -30, 6], [6, -60, 38, -42]];
  for (const [x1, y1, x2, y2] of hl) ribbon(ctx, [[x1, y1], [(x1 + x2) / 2 + 3, (y1 + y2) / 2 - 3], [x2, y2]], lens(2.2), C.w);
  ctx.restore();
  rim(ctx, hp, 5, [50, 8, 24, 6]);
  { const L = litDir(ctx); ribbon(ctx, tuftS, taper(7, 0.6), C.k); ribbon(ctx, tuftS.slice(2, -3).map(([x, y]) => [x + L[0] * 2.5, y + L[1] * 2.5]), lens(1.3), C.w); }
  // 耳朵
  inked(ctx, c => { c.beginPath(); c.ellipse(-16, 4, 8, 11, -0.2, 0, 7); }, C.w, 4);
  ribbon(ctx, arcPts(-16, 4, 4.5, -1.2, 1.6, 6), lens(1.6), C.k);
  // 眼鏡＋眼睛
  const eyeO = e.open ?? 1, wide = e.wide || 0, px = e.px || 0, py = e.py || 0;
  const lensC = [[22, -4, 13.5], [-3, -4, 11]];
  for (const [ex, ey, er] of lensC) {
    if (eyeO < 0.15) { ribbon(ctx, arcPts(ex, ey - 2, er * 0.5, 0.3, 2.85, 8), lens(1.8), C.k); }
    else {
      if (wide > 0.05) {
        ctx.beginPath(); ctx.arc(ex + px * 0.5, ey + py * 0.5, er * 0.5 * (0.7 + wide * 0.3), 0, 7); ctx.lineWidth = 2.4; ctx.strokeStyle = C.k; ctx.stroke();
        ctx.beginPath(); ctx.arc(ex + px, ey + py, 2.6, 0, 7); ctx.fillStyle = C.k; ctx.fill();
      } else {
        const ry = 5.2 * eyeO;
        ctx.beginPath(); ctx.ellipse(ex + px, ey + py + (1 - eyeO) * 2.5, 4.2, ry, 0, 0, 7); ctx.fillStyle = C.k; ctx.fill();
        ctx.beginPath(); ctx.arc(ex + px + 1.6, ey + py - ry * 0.4 + (1 - eyeO) * 2.5, 1.3, 0, 7); ctx.fillStyle = C.w; ctx.fill();
        if (eyeO < 0.85) ribbon(ctx, [[ex - 8, ey + 2.5 - 6 * eyeO], [ex, ey + 1.5 - 6 * eyeO], [ex + 8, ey + 2.5 - 6 * eyeO]], lens(2), C.k);
      }
    }
    if (!day) ribbon(ctx, arcPts(ex, ey + 3, er * 0.95, 0.45, 2.7, 8), lens(2.6), C.k); // 黑眼圈
    ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.lineWidth = 4.2; ctx.strokeStyle = C.k; ctx.stroke();
  }
  ribbon(ctx, [[8, -6], [11, -9], [14, -6]], u => 1.8, C.k);
  ribbon(ctx, [[-14, -6], [-22, -3]], u => 1.6, C.k);
  // 眉毛
  const bw = e.brow || 0;
  ribbon(ctx, [[12, -24 + bw * 2], [22, -26 - bw * 1], [33, -24 - bw * 3]], lens(2.6), C.k);
  ribbon(ctx, [[-10, -22 - bw * 2], [-3, -24], [5, -22 + bw * 2]], lens(2.2), C.k);
  // 鼻子
  ribbon(ctx, [[40, -4], [47, 9], [40, 13]], taper(2.4, 1), C.k);
  // 嘴
  const m = e.mouth || 'flat', mo = e.mo || 0;
  if (m === 'flat') ribbon(ctx, [[20, 27], [27, 28 + (e.frown || 0) * 2], [34, 26]], lens(2.2), C.k);
  else if (m === 'o') { ctx.beginPath(); ctx.ellipse(28, 28, 4 + mo, 5 + mo * 1.5, 0, 0, 7); ctx.fillStyle = C.k; ctx.fill(); }
  else if (m === 'talk') { ctx.beginPath(); ctx.ellipse(28, 27 + mo * 2, 7, 1.6 + mo * 6.5, 0.1, 0, 7); ctx.fillStyle = C.k; ctx.fill(); if (mo > 0.4) { ctx.beginPath(); ctx.ellipse(29, 29 + mo * 4, 4, 1.8 * mo, 0, 0, 7); ctx.fillStyle = C.red; ctx.fill(); } }
  ctx.restore();
}

// ---------- 角色 ----------
// P: { x,y (腳底世界座標), s, facing(1 右 / -1 左), mode 'day'|'night', tq, pose{...}, expr{...},
//      hold 'flashlight'|'phone', lightOn, phoneGlow, beamLit, strings(帽繩擺動) }
function drawAzhe(ctx, P) {
  const day = P.mode === 'day', p = P.pose, R = rig(p);
  ctx.save(); ctx.translate(P.x, P.y); ctx.scale(P.s * P.facing, P.s);
  const top = day ? C.red : C.k, pants = day ? C.w : C.ind, br = p.breath || 0;
  // 後手臂
  tube(ctx, [R.shB, R.eB, R.hB], 25, top, 4.5);
  if (P.holdB === 'phone') phone(ctx, R.hB, R.eB, P.phoneGlow);
  hand(ctx, R.hB, 9.5);
  // 帽子（夜：帽兜堆在後頸）
  if (!day) { const hood = c => { c.beginPath(); c.ellipse(R.neck[0] - R.fw[0] * 20, R.neck[1] - 2, 26, 18, R.lean, 0, 7); }; inked(ctx, hood, C.k, 4.5); rim(ctx, hood, 6); }
  // 腿
  const legB = [R.hipB, R.kB, R.fB], legF = [R.hipF, R.kF, R.fF];
  tube(ctx, legB, 33, pants, 4.5); if (!day) stripes(ctx, legB, 33); else legShade(ctx, legB, 33);
  shoe(ctx, R.fB, day);
  tube(ctx, legF, 33, pants, 4.5); if (!day) stripes(ctx, legF, 33); else legShade(ctx, legF, 33);
  shoe(ctx, R.fF, day);
  // 身體
  const tp = torsoPts(R, day, br), tpath = c => { c.beginPath(); smoothClosed(c, tp, 0.9); };
  inked(ctx, tpath, top, 5);
  const mid = [(R.sh[0] + R.hip[0]) / 2, (R.sh[1] + R.hip[1]) / 2];
  if (day) hatch(ctx, tpath, mid[0], mid[1], 70, { gap: 10, w: 2.2, start: 0.35, seed: 12 });
  else hatch(ctx, tpath, mid[0], mid[1], 70, { gap: 11, w: 2.2, start: 0.25, seed: 13, lit: true, color: C.w });
  if (!day) rim(ctx, tpath, 8);
  if (P.beamLit && !day) { // 手電筒照到的前胸：刻白線
    ctx.save(); tpath(ctx); ctx.clip();
    for (let i = 0; i < 9; i++) { const yy = R.sh[1] + 10 + i * 9; gouge(ctx, mid[0] + 8, yy, mid[0] + 34, yy - 4, 2.4 * P.beamLit, C.w); }
    ctx.restore();
  }
  // 衣服細節
  const f = R.fw, u = R.up, at = (b, fx, ux) => [b[0] + f[0] * fx + u[0] * ux, b[1] + f[1] * fx + u[1] * ux];
  if (day) {
    // 襯衫領＋拉鍊＋太陽徽章
    inked(ctx, c => { c.beginPath(); const a = at(R.sh, -6, 6), b = at(R.sh, 16, 4), d = at(R.sh, 8, -18); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.closePath(); }, C.w, 3.5);
    ribbon(ctx, [at(R.hip, -34, 8), at(R.hip, 0, 6), at(R.hip, 34, 8)], lens(2.4), C.k);
    const s0 = at(mid, 14, 16);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; gouge(ctx, s0[0] + Math.cos(a) * 9, s0[1] + Math.sin(a) * 9, s0[0] + Math.cos(a) * 15, s0[1] + Math.sin(a) * 15, 2.4, C.k); }
    ctx.beginPath(); ctx.arc(s0[0], s0[1], 7.5, 0, 7); ctx.fillStyle = C.k; ctx.fill();
    ctx.beginPath(); ctx.arc(s0[0], s0[1], 5.5, 0, 7); ctx.fillStyle = C.och; ctx.fill();
  } else {
    // 帽繩（會擺）＋月亮印花＋口袋
    const sw = P.strings || 0;
    for (const dx of [6, 18]) {
      const a = at(R.sh, dx, -6); const b = [a[0] + Math.sin(sw) * 12 + f[0] * 2, a[1] + 40];
      ribbon(ctx, [a, [(a[0] + b[0]) / 2 + sw * 3, (a[1] + b[1]) / 2], b], u2 => 1.8, C.w);
      ctx.beginPath(); ctx.arc(b[0], b[1] + 2, 3, 0, 7); ctx.fillStyle = C.w; ctx.fill();
    }
    const m0 = at(mid, 12, 10);
    ctx.beginPath(); ctx.arc(m0[0], m0[1], 11, 0, 7); ctx.fillStyle = C.och; ctx.fill();
    ctx.beginPath(); ctx.arc(m0[0] + 5, m0[1] - 3, 9, 0, 7); ctx.fillStyle = C.ind; ctx.fill();
    ribbon(ctx, [at(R.hip, -6, 30), at(R.hip, 14, 32), at(R.hip, 22, 12)], lens(2.2), C.k);
  }
  // 頭
  drawHead(ctx, R, P);
  // 前手臂
  tube(ctx, [R.shF, R.eF, R.hF], 25, top, 4.5);
  if (P.holdF === 'flashlight') flashlight(ctx, R.hF, P.aim, P.lightOn);
  if (P.holdF === 'phone') phone(ctx, R.hF, R.eF, P.phoneGlow);
  hand(ctx, R.hF, 10);
  ctx.restore();
  return R;
}
function flashlight(ctx, h, aim, on) {
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(aim);
  inked(ctx, c => { c.beginPath(); c.roundRect(-14, -7, 42, 14, 3); }, C.k, 3);
  inked(ctx, c => { c.beginPath(); c.moveTo(26, -10); c.lineTo(38, -12); c.lineTo(38, 12); c.lineTo(26, 10); c.closePath(); }, C.k, 3);
  ctx.beginPath(); ctx.ellipse(38, 0, 3.5, 11, 0, 0, 7); ctx.fillStyle = on ? C.och : C.w; ctx.fill();
  if (on) { ctx.beginPath(); ctx.ellipse(38.5, 0, 2, 7, 0, 0, 7); ctx.fillStyle = C.w; ctx.fill(); }
  gouge(ctx, -8, -3, 18, -3, 1.6, C.w);
  ctx.restore();
}
function phone(ctx, h, e, glow) {
  const a = Math.atan2(h[1] - e[1], h[0] - e[0]);
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(a - Math.PI / 2 + 0.3);
  inked(ctx, c => { c.beginPath(); c.roundRect(-9, -2, 18, 30, 3); }, C.k, 3);
  ctx.beginPath(); ctx.roundRect(-6.5, 1, 13, 23, 2); ctx.fillStyle = glow > 0.4 ? C.och : C.ind; ctx.fill();
  if (glow > 0.4) for (let i = 0; i < 3; i++) gouge(ctx, -4, 6 + i * 5, 4, 6 + i * 5, 1.4, C.w);
  ctx.restore();
}

// ---------- 手電筒光束 ----------
function drawBeam(ctx, from, to, k, tq, pass) {
  const ang = Math.atan2(to[1] - from[1], to[0] - from[0]), len = Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.1, sp = 0.13;
  const cone = c => { c.beginPath(); c.moveTo(from[0], from[1]); c.lineTo(from[0] + Math.cos(ang - sp) * len, from[1] + Math.sin(ang - sp) * len); c.lineTo(from[0] + Math.cos(ang + sp) * len, from[1] + Math.sin(ang + sp) * len); c.closePath(); };
  const fl = 1 + 0.06 * vnoise(tq * 9);
  if (pass === 0) {
    const gr = ctx.createLinearGradient(from[0], from[1], from[0] + Math.cos(ang) * len, from[1] + Math.sin(ang) * len);
    gr.addColorStop(0, C.och); gr.addColorStop(0.8, 'rgba(227,168,63,0.6)'); gr.addColorStop(1, 'rgba(227,168,63,0)');
    ctx.save(); cone(ctx); ctx.globalAlpha = 0.34 * k * fl; ctx.fillStyle = gr; ctx.fill();
    ctx.clip();
    const R = rng(55);
    for (let i = 0; i < 26; i++) {
      const a = ang + (R() - 0.5) * sp * 1.8, r0 = 30 + R() * 160, r1 = Math.min(len * 0.98, r0 + 140 + R() * len * 0.8);
      ctx.globalAlpha = k * (0.5 + 0.5 * R());
      gouge(ctx, from[0] + Math.cos(a) * r0, from[1] + Math.sin(a) * r0, from[0] + Math.cos(a) * r1, from[1] + Math.sin(a) * r1, 1.5 + R() * 2.5, C.w);
    }
    // 光裡的灰塵
    for (let i = 0; i < 22; i++) {
      const a = ang + (R() - 0.5) * sp * 1.6, r = 80 + ((R() * len * 0.9 + tq * (12 + R() * 20)) % (len * 0.9));
      const x = from[0] + Math.cos(a) * r + Math.sin(tq * 1.3 + i) * 4, y = from[1] + Math.sin(a) * r - ((tq * 6 + i * 13) % 30);
      ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(x, y, 1.6 + R() * 1.6, 0, 7); ctx.fillStyle = C.w; ctx.fill();
    }
    ctx.restore();
  } else {
    ctx.save(); cone(ctx); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.16 * k * fl; ctx.fillStyle = C.och; ctx.fill(); ctx.restore();
  }
}

// ---------- 前景草叢（螢幕座標） ----------
function drawTuft(ctx, x, y, s, tq, seed, flip = 1) {
  const R = rng(seed);
  for (let i = 0; i < 16; i++) {
    const bx = x + (R() - 0.5) * 140 * s, h = (90 + R() * 170) * s, lean = (R() - 0.5) * 0.9 * flip, ph = R() * 6;
    const sway = Math.sin(tq * 2.2 + ph + bx * 0.004) * 0.12 + Math.sin(tq * 5.3 + ph) * 0.03;
    const P = []; for (let k = 0; k <= 8; k++) { const u = k / 8, a = lean + (sway + lean * 0.6) * u * u; P.push([bx + Math.sin(a) * h * u, y - Math.cos(a) * h * u]); }
    ribbon(ctx, P.map(([a, b]) => [a - 2, b + 2]), taper(9 * s, 0.4), C.k);
    ribbon(ctx, P, taper(8 * s, 0.4), C.k);
    if (R() < 0.6) ribbon(ctx, P.slice(2, 7).map(([a, b]) => [a + 2.5 * s, b]), lens(1.6 * s), C.w);
  }
}

// ---------- 字幕／標題卡（螢幕座標，可重用） ----------
function drawSubtitle(ctx, speaker, text, a, side = 'day') {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a);
  const y = 1004 + (1 - eOut(a)) * 10;
  ctx.font = 'bold 52px "Noto Sans CJK TC"'; const tw = ctx.measureText(text).width;
  ctx.font = 'bold 34px "Noto Sans CJK TC"'; const lw = ctx.measureText(speaker).width;
  const padX = 34, gapL = 26, bw = lw + 40 + gapL + tw + padX * 2, bh = 96, x0 = W / 2 - bw / 2, y0 = y - bh;
  // 紙條：黑框＋陰影側壓粗
  ctx.fillStyle = C.k; ctx.fillRect(x0 - 6, y0 - 2, bw + 4, bh + 8);
  ctx.fillStyle = C.w; ctx.fillRect(x0, y0, bw, bh);
  ctx.lineWidth = 4; ctx.strokeStyle = C.k; ctx.strokeRect(x0, y0, bw, bh);
  // 說話者標籤（日＝朱紅，夜＝靛藍）
  const lx = x0 + padX * 0.6, ly = y0 + 18;
  ctx.fillStyle = side === 'day' ? C.red : C.ind; ctx.fillRect(lx, ly, lw + 40, bh - 36);
  ctx.fillStyle = C.w; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(speaker, lx + 20, y0 + bh / 2 + 1);
  ctx.font = 'bold 52px "Noto Sans CJK TC"'; ctx.fillStyle = C.k;
  ctx.fillText(text, lx + lw + 40 + gapL, y0 + bh / 2 + 2);
  ctx.restore();
}
function drawTitleCard(ctx, big, small, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a);
  const x = 96, y = 92;
  ctx.font = 'bold 40px "Noto Sans CJK TC"'; const bw = ctx.measureText(big).width + 36;
  ctx.fillStyle = C.red; ctx.fillRect(x, y, bw, 64);
  ctx.strokeStyle = C.w; ctx.lineWidth = 2.5; ctx.strokeRect(x + 6, y + 6, bw - 12, 52);
  ctx.fillStyle = C.w; ctx.textBaseline = 'middle'; ctx.fillText(big, x + 18, y + 34);
  ctx.font = 'bold 36px "Noto Sans CJK TC"'; ctx.fillStyle = SCENE.night ? C.w : C.k; ctx.fillText(small, x + bw + 22, y + 34);
  ctx.restore();
}
function drawEmanata(ctx, c, r, a, k, seedAng) { // 驚嚇刻線
  if (k <= 0) return;
  for (let i = 0; i < 3; i++) {
    const ang = seedAng + (i - 1) * 0.42, r0 = r * (1 + 0.1 * (1 - k)), r1 = r0 + 34 * k;
    gouge(ctx, c[0] + Math.cos(ang) * r0, c[1] + Math.sin(ang) * r0, c[0] + Math.cos(ang) * r1, c[1] + Math.sin(ang) * r1, 5 * a, C.w);
  }
}

// ---------- 紙、紋理、框 ----------
function makePaper() {
  const [c, g] = mk(W, H); g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  const R = rng(3);
  for (let i = 0; i < 60; i++) { const x = R() * W, y = R() * H, r = 80 + R() * 300, gr = g.createRadialGradient(x, y, 0, x, y, r); const d = R() < 0.5; gr.addColorStop(0, d ? 'rgba(120,90,50,0.05)' : 'rgba(255,255,245,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 5000; i++) { const x = R() * W, y = R() * H, a = R() * 6.28, l = 3 + R() * 12; g.strokeStyle = R() < 0.5 ? 'rgba(110,85,50,0.10)' : 'rgba(255,255,250,0.18)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const id = g.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0); return c;
}
function makeGrain(seed) { // 白點＝沒吃到墨的地方；橫向淡紋＝滾筒痕
  const [c, g] = mk(W, H), R = rng(seed);
  g.fillStyle = '#fff';
  for (let i = 0; i < 9000; i++) { const x = R() * W, y = R() * H, s = 0.6 + R() * 1.1; g.globalAlpha = 0.18 + R() * 0.4; g.fillRect(x, y, s, s); }
  for (let i = 0; i < 420; i++) { const cx = R() * W, cy = R() * H, r = 4 + R() * 16, n = 6 + R() * 26; for (let j = 0; j < n; j++) { const a = R() * 6.28, d = Math.sqrt(R()) * r, s = 0.7 + R() * 1.6; g.globalAlpha = 0.25 + R() * 0.45; g.fillRect(cx + Math.cos(a) * d * 1.6, cy + Math.sin(a) * d * 0.7, s * 1.4, s * 0.8); } }
  for (let i = 0; i < 90; i++) { g.globalAlpha = 0.025 + R() * 0.05; g.fillRect(0, R() * H, W, 1 + R() * 4); }
  for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H, r = 120 + R() * 380, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.09)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.globalAlpha = 1; return c;
}
function makeFrame() { // 版面邊緣：紙的留白＋不規則的版緣
  const [c, g] = mk(W, H), R = rng(8), m = 22;
  g.beginPath(); g.rect(0, 0, W, H);
  const P = [];
  for (let x = m; x < W - m; x += 24) P.push([x, m + R() * 4]);
  for (let y = m; y < H - m; y += 24) P.push([W - m - R() * 4, y]);
  for (let x = W - m; x > m; x -= 24) P.push([x, H - m - R() * 4]);
  for (let y = H - m; y > m; y -= 24) P.push([m + R() * 4, y]);
  g.moveTo(P[0][0], P[0][1]); for (const p of P) g.lineTo(p[0], p[1]); g.closePath();
  g.fillStyle = '#fff'; g.fill('evenodd'); return c;
}

// ---------- 鏡頭 ----------
const SHOTS = { A: { cx: 1000, cy: 612, z: 1.22, m: 1.04 }, B: { cx: 960, cy: 596, z: 1.8, m: 1.06 } };
function camT(sh, push) { const z = sh.z * push; return [z, 0, 0, z, W / 2 - sh.cx * z, H / 2 - sh.cy * z]; }
function makeLayer(sh, fn) {
  const [c, g] = mk(W * sh.m, H * sh.m); const z = sh.z * sh.m;
  g.setTransform(z, 0, 0, z, W * sh.m / 2 - sh.cx * z, H * sh.m / 2 - sh.cy * z); Z = z; fn(g); return c;
}
function blitLayer(ctx, layer, sh, push) {
  const k = push / sh.m; ctx.setTransform(k, 0, 0, k, W / 2 - layer.width / 2 * k, H / 2 - layer.height / 2 * k); ctx.drawImage(layer, 0, 0); ctx.setTransform(1, 0, 0, 1, 0, 0);
}

let CA = null;
function init() {
  if (CA) return CA;
  CA = { paper: makePaper(), grain: [makeGrain(101), makeGrain(202), makeGrain(303)], frame: makeFrame(), layers: {} };
  for (const k of ['A', 'B']) CA.layers[k] = { sky: makeLayer(SHOTS[k], g => drawSkyLayer(g, SCENE)), ground: makeLayer(SHOTS[k], drawGroundLayer) };
  const [s, sg] = mk(W, H); CA.S = s; CA.sg = sg;
  return CA;
}

// ---------- 表演（時間軸） ----------
const CUT = 4.25;
const DAY_X = 700, NIGHT_STOP = 1176, BOULDER = { x: 960, r: 128 };
function dayState(t) {
  const P = { x: DAY_X, y: groundY(DAY_X), s: 0.98, facing: 1, mode: 'day', tq: t, holdF: 'flashlight' };
  const br = Math.sin(t * Math.PI * 2 / 2.6) * 1.6;
  let cr = 1.0, headDy = 0, lean = 0.05;
  // 1.9 先微抬（預備）→ 2.0–2.3 縮下去（含過衝）→ 2.8 再探頭 → 3.55–3.9 再壓低蓄力 → 3.9–4.15 彈起
  cr += -0.06 * Math.sin(Math.PI * seg(t, 1.85, 2.0));
  cr += 0.26 * eBack(seg(t, 2.0, 2.28)) - 0.1 * ease(seg(t, 2.8, 3.1));
  headDy += 10 * eBack(seg(t, 2.0, 2.28)) - 5 * ease(seg(t, 2.8, 3.1));
  cr += 0.14 * ease(seg(t, 3.55, 3.88));
  // 0.8–1.45 打哈欠（身體往上伸、頭往後仰），1.45–1.75 甩頭提神
  const yawn = Math.sin(Math.PI * seg(t, 0.8, 1.45));
  cr -= 0.12 * yawn;
  const shake = t > 1.45 && t < 1.8 ? Math.sin((t - 1.45) * 38) * 0.09 * (1 - seg(t, 1.45, 1.8)) : 0;
  const up = eBack(seg(t, 3.9, 4.15), 1.4);
  cr = lerp(cr, 0.0, up); headDy = lerp(headDy, 0, up); lean = lerp(lean, -0.04, up);
  // B 鏡：向前逼一步（說話前），然後穩住
  lean += 0.08 * ease(seg(t, 5.05, 5.45)) - 0.03 * ease(seg(t, 7.2, 7.8));
  const jit = t > CUT ? Math.sin((t - CUT) * 30) * Math.exp(-(t - CUT) * 7) * 0.03 : 0;
  // 手：蹲著時抱在胸前；彈起後舉手電筒
  const R0 = rig({ crouch: cr, lean: lean + jit, breath: br });
  const chest = [R0.shF[0] + 28, R0.shF[1] + 40];
  const target = toWorldN(nightState(Math.max(t, 4.2)), 'head');
  const sw = toWorld(P, R0.shF); let aim = Math.atan2(target[1] - sw[1], (target[0] - sw[0]) * P.facing);
  const reach = [R0.shF[0] + Math.cos(aim) * 90, R0.shF[1] + Math.sin(aim) * 90];
  const ra = ease(seg(t, 3.95, 4.15));
  const handF = [lerp(chest[0], reach[0], ra), lerp(chest[1], reach[1], ra)];
  const aimNow = lerp(-0.5, aim, ra);
  // 眼神：蹲著時左右瞄，被嚇到時睜大，說話時皺眉
  let px = 3, open = 1, wide = 0, brow = 0, mouth = 'flat', mo = 0, frown = 0;
  if (t < 0.4) px = 3.5; else if (t < 0.75) px = -2.5; else if (t < 1.5) px = 0; else px = 3.5;
  px = lerp(px, 4, seg(t, 2.0, 2.2));
  wide = ease(seg(t, 4.05, 4.2)) * (1 - ease(seg(t, 4.95, 5.2)));
  brow = 0.9 * ease(seg(t, 4.95, 5.25));
  if (yawn > 0.05) { open = 1 - 0.92 * clamp(yawn * 1.6); mouth = 'o'; mo = 5 * yawn; brow = -0.6 * yawn; }
  if (t > 1.9 && t < 2.0) open = 0.1; // 眨眼
  if (t > 5.2 && t < 7.35) {
    mouth = 'talk'; const k = (t - 5.2) * 12; mo = 0.25 + 0.75 * Math.abs(Math.sin(k * 1.3 + Math.sin(k * 0.7)));
    if ((t > 6.05 && t < 6.2) || (t > 7.0 && t < 7.1)) mo = 0.1; // 句中換氣（逗號）
  } else if (t > 7.35) { mouth = 'flat'; frown = 1; }
  P.pose = { crouch: cr, lean: lean + jit, breath: br, headDy, headTilt: -0.04 - 0.04 * up - 0.28 * yawn + shake, handF, handB: [R0.shB[0] - 10 + cr * 26, R0.shB[1] + 86 - cr * 30] };
  P.aim = aimNow; P.lightOn = t >= 4.15;
  P.expr = { px, py: 0, open, wide, brow, mouth, mo, frown };
  P.tuft = -0.25 * Math.sin(Math.PI * seg(t, 3.9, 4.3)) + 0.2 * Math.sin(Math.PI * seg(t, 2.0, 2.4));
  return P;
}
function nightX(t) {
  const u = seg(t, 1.7, 3.5); const e = u < 0.75 ? u / 0.75 * 0.84 : 0.84 + eOut((u - 0.75) / 0.25) * 0.16;
  return lerp(1910, NIGHT_STOP, e);
}
function nightState(t) {
  const x = nightX(t), P = { x, y: groundY(x), s: 0.98, facing: -1, mode: 'night', tq: t };
  const dist = 1910 - x, ph = dist / 42 * Math.PI, walking = t < 3.55;
  const br = Math.sin(t * Math.PI * 2 / 3.1 + 1) * 1.4;
  const slope = (groundY(x - 4) - groundY(x + 4)) / 8; // 局部座標 x 朝左
  let footF = [12, -10], footB = [-10, -10], bob = 0;
  if (walking) {
    const w = 1 - ease(seg(t, 3.25, 3.55));
    footF = [22 * Math.sin(ph) * w + 2, -10 - Math.max(0, Math.cos(ph)) * 13 * w];
    footB = [22 * Math.sin(ph + Math.PI) * w - 2, -10 - Math.max(0, Math.cos(ph + Math.PI)) * 13 * w];
    bob = -Math.abs(Math.cos(ph)) * 4 * w + 2;
  }
  footF[1] += footF[0] * slope; footB[1] += footB[0] * slope;
  // 走路：駝背低頭看手機；到石頭前停、放下手機、伸手搭石頭、壓低準備推
  let lean = 0.16, headTilt = 0.32, crouch = 0, headDx = 0;
  const stop = ease(seg(t, 3.45, 3.75)), push = ease(seg(t, 3.8, 4.2));
  headTilt = lerp(headTilt, -0.05, stop); lean = lerp(lean, 0.06, stop) + 0.05 * Math.sin(Math.PI * seg(t, 3.45, 3.8));
  lean += 0.2 * push; crouch += 0.16 * push;
  // 被光照到：一震、身體往後彈直、頭轉向光
  const startle = eBack(seg(t, 4.17, 4.42), 2.2);
  lean = lerp(lean, -0.1, startle); crouch = lerp(crouch, 0.02, startle); headTilt = lerp(headTilt, -0.12, startle);
  lean += 0.02 * ease(seg(t, 6.0, 6.6)) - 0.02 * ease(seg(t, 6.6, 7.4)); // 吞口水
  const R0 = rig({ crouch, lean, breath: br, bob });
  // 手：前手拿手機（走路時舉在胸前，停下放到腰邊）；後手伸去搭石頭
  const phoneUp = [R0.shF[0] + 32, R0.shF[1] + 36], phoneDown = [R0.shF[0] + 8, R0.shF[1] + 88];
  const swingF = walking ? Math.sin(ph) * 6 : 0;
  const handF = [lerp(phoneUp[0], phoneDown[0], stop) + swingF, lerp(phoneUp[1], phoneDown[1], stop) - 6 * startle];
  const bw = [BOULDER.x + BOULDER.r * 0.84, groundY(BOULDER.x) - BOULDER.r * 1.12]; // 石頭右側
  const bl = [(bw[0] - x) * -1 / P.s, (bw[1] - P.y) / P.s];
  const hang = [R0.shB[0] - 14 - Math.sin(ph) * 10 * (walking ? 1 : 0), R0.shB[1] + 92];
  const reachK = ease(seg(t, 3.5, 3.85));
  const handB = [lerp(hang[0], bl[0], reachK), lerp(hang[1], bl[1], reachK)];
  // 表情
  let open = 0.55, wide = 0, px = 2, py = 2, mouth = 'flat', mo = 0;
  if (t > 2.9 && t < 3.02) open = 0.08;
  if (t > 3.0 && t < 3.6) { mouth = 'o'; mo = 1.5 * Math.sin(Math.PI * seg(t, 3.0, 3.6)); open = lerp(0.55, 0.25, Math.sin(Math.PI * seg(t, 3.0, 3.6))); } // 打哈欠
  py = lerp(5, 0, stop); px = lerp(1, 3, stop);
  if (t > 4.17) { wide = ease(seg(t, 4.17, 4.3)); mouth = 'o'; mo = 0.3 * (1 - ease(seg(t, 5.6, 6.2))); px = 3; py = -1; open = 1; }
  if (t > 6.0) mouth = mo > 0.05 ? 'o' : 'flat';
  for (const b of [6.32, 7.55]) if (t > b && t < b + 0.13) { open = 0.06; wide = 0; }
  P.pose = { crouch, lean, breath: br, bob, footF, footB, headTilt, headDx, handF, handB, elbowB: 1 };
  P.holdF = 'phone'; P.phoneGlow = 1 - 0.85 * ease(seg(t, 7.35, 7.6)) + 0.06 * vnoise(t * 5); P.beamLit = ease(seg(t, 4.15, 4.25));
  P.expr = { open, wide, px, py, mouth, mo, brow: t > 4.17 ? -0.8 : 0.4 };
  P.strings = Math.sin(t * 2.3) * 0.25 + (walking ? Math.sin(ph) * 0.35 : 0) + 0.4 * Math.sin(Math.PI * seg(t, 4.17, 4.6));
  P.tuft = 0.35 * Math.sin(Math.PI * seg(t, 4.17, 4.5)) + (walking ? Math.sin(ph * 2) * 0.08 : 0);
  return P;
}
function toWorldN(P, part) { const R = rig(P.pose); return toWorld(P, R[part]); }

// ---------- 主畫面 ----------
export async function draw(out, t) {
  const A = init(), S = A.S, g = A.sg;
  const tq = Math.floor(t * 12 + 1e-6) / 12; // 一拍二
  const shot = tq < CUT ? 'A' : 'B', sh = SHOTS[shot];
  const push = shot === 'A' ? 1 + 0.025 * ease(tq / CUT) : 1 + 0.05 * ease((tq - CUT) / (8 - CUT));
  const pushFar = 1 + (push - 1) * 0.5, pushFg = 1 + (push - 1) * 1.8;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  // 遠景
  blitLayer(g, A.layers[shot].sky, sh, pushFar);
  g.setTransform(...camT(sh, pushFar)); Z = sh.z * pushFar;
  if (SCENE.night) drawStars(g, tq);
  drawWisps(g, tq, SCENE.night ? C.w : C.k);
  // 地面
  blitLayer(g, A.layers[shot].ground, sh, push);
  g.setTransform(...camT(sh, push)); Z = sh.z * push;
  const D = dayState(tq), N = nightState(tq);
  // 手機光照在地上（走路時）
  if (N.x < 1900) {
    g.save(); g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 3; i++) { g.globalAlpha = 0.22; g.fillStyle = C.och; g.beginPath(); g.ellipse(N.x - 30, N.y + 6, 90 - i * 26, 16 - i * 4, 0, 0, 7); g.fill(); }
    g.restore();
  }
  drawBoulder(g, { x: BOULDER.x, y: groundY(BOULDER.x) + 6, r: BOULDER.r, rot: -0.08, tq });
  // 光束（底層）
  const lightK = clamp((tq - 4.15) * 20);
  const DR = rig(D.pose), lensW = toWorld(D, [DR.hF[0] + Math.cos(D.aim) * 40, DR.hF[1] + Math.sin(D.aim) * 40]);
  const NR = rig(N.pose), nHead = toWorld(N, NR.head);
  if (lightK > 0) drawBeam(g, lensW, [nHead[0] + 10, nHead[1] + 30], lightK, tq, 0);
  drawAzhe(g, N);
  drawAzhe(g, D);
  drawHideRock(g, { x: DAY_X + 40, y: groundY(DAY_X) + 18, w: 250, h: 178 });
  if (lightK > 0) drawBeam(g, lensW, [nHead[0] + 10, nHead[1] + 30], lightK, tq, 1);
  // 驚嚇刻線
  if (shot === 'B') {
    const ek = eOut(seg(tq, 4.25, 4.5)) * (1 - ease(seg(tq, 4.75, 5.0)));
    drawEmanata(g, nHead, 74, 1, ek, -1.2);
    drawEmanata(g, toWorld(D, DR.head), 74, 1, ek, -1.9);
  }
  // 前景草（螢幕座標，視差較大）
  g.setTransform(pushFg, 0, 0, pushFg, W / 2 * (1 - pushFg), H / 2 * (1 - pushFg)); Z = 1;
  if (shot === 'A') { drawTuft(g, 120, 1110, 1.1, tq, 61); drawTuft(g, 1830, 1120, 1.25, tq, 62, -1); drawTuft(g, 1600, 1130, 0.8, tq, 63); }
  else { drawTuft(g, 90, 1120, 1.5, tq, 64); drawTuft(g, 1860, 1130, 1.6, tq, 65, -1); }
  // 紋理（每兩格換版）、版緣
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(A.grain[Math.floor(t * 12 + 1e-6) % 3], 0, 0);
  g.drawImage(A.frame, 0, 0);
  // 文字
  drawTitleCard(g, '03:00', '凌晨三點・山頂', ease(seg(t, 0.25, 0.6)) * (1 - ease(seg(t, 2.2, 2.6))));
  drawSubtitle(g, '白天的阿哲', '你為什麼每天晚上都把它推回來？', seg(t, 5.15, 5.35), 'day');
  // 印到紙上
  out.setTransform(1, 0, 0, 1, 0, 0); out.globalCompositeOperation = 'source-over';
  out.drawImage(A.paper, 0, 0);
  out.globalCompositeOperation = 'multiply'; out.drawImage(S, 0, 0);
  out.globalCompositeOperation = 'source-over';
}
