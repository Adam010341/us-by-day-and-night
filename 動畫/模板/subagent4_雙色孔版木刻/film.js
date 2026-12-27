// 雙色孔版木刻（Risograph × Linocut）模板
// 規則：
//  - 只有兩種油墨（藍 INK.b、螢光橘 INK.o）＋紙色。重疊用 multiply 疊出近黑的第三色。
//  - 調子只用網點（藍 15°、橘 75°，網屏固定在紙上）或實墨；亮部＝刻掉油墨露出紙（knock / carve）。
//  - 輪廓是刻出來的：手抖的粗線、尖頭刀痕；每 2 格重刻一次（boil），版與版之間有固定套印偏差。
//  - 光：月光從右上（冷光＝只去掉藍墨）；手電筒是「白天」的光（暖光＝去藍＋加橘）。
//  - 角色、石頭、場景、字幕都是可帶參數的函式，方便接其他鏡頭。
export const duration = 8;
const W = 1920, H = 1080;
export const INK = { b: '#2A4CA0', o: '#FF6A2A', paper: '#F2EAD9' };
const FONT = '"Noto Sans CJK TC"';

// ---------------- 數學小工具 ----------------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const eOut = u => 1 - Math.pow(1 - clamp(u), 3);
const eIn = u => Math.pow(clamp(u), 3);
const lin = u => clamp(u);
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// 關鍵格：[[時間, 值, 進入這格的緩動], ...]
function key(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [t0, v0] = k[i - 1], [t1, v1, e] = k[i]; return lerp(v0, v1, (e || smooth)((t - t0) / (t1 - t0))); }
  return k[k.length - 1][1];
}
const step = (t, k) => { let v = k[0][1]; for (const [a, b] of k) if (t >= a) v = b; return v; };

// ---------------- 路徑工具 ----------------
function ell(cx, cy, rx, ry, n = 16, rot = 0) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; p.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]); } return p; }
function wob(pts, seed, a) { const r = rng(seed); return pts.map(([x, y]) => [x + (r() - .5) * 2 * a, y + (r() - .5) * 2 * a]); }
function blob(g, pts) { const n = pts.length; g.beginPath(); const a = pts[n - 1], b = pts[0]; g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); } g.closePath(); }
function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
function curve(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); if (pts.length === 2) { g.lineTo(pts[1][0], pts[1][1]); return; } for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; const end = i === pts.length - 2 ? q : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; g.quadraticCurveTo(p[0], p[1], end[0], end[1]); } }
// 尖頭刀痕（加到目前路徑）
function gouge(g, x1, y1, x2, y2, w, bend = 0) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; g.moveTo(x1, y1); g.quadraticCurveTo(mx + nx * (w + bend), my + ny * (w + bend), x2, y2); g.quadraticCurveTo(mx - nx * (w - bend), my - ny * (w - bend), x1, y1); g.closePath(); }

// ---------------- 網點 ----------------
const CELL = 9, SCREEN = { b: 15, o: 75 }, toneCache = {};
function tile(ink, lvl) {
  const c = new OffscreenCanvas(CELL, CELL), g = c.getContext('2d'), d = lvl / 20; g.fillStyle = INK[ink];
  if (d <= 0.7) { g.beginPath(); g.arc(CELL / 2, CELL / 2, CELL * Math.sqrt(d / Math.PI), 0, 7); g.fill(); }
  else { g.fillRect(0, 0, CELL, CELL); g.globalCompositeOperation = 'destination-out'; const r = CELL * Math.sqrt((1 - d) / Math.PI); for (const [x, y] of [[0, 0], [CELL, 0], [0, CELL], [CELL, CELL]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  return c;
}
function tone(g, ink, d) {
  if (d >= 0.97) return INK[ink];
  const lvl = Math.max(1, Math.round(d * 20)), k = ink + lvl;
  let p = toneCache[k]; if (!p) p = toneCache[k] = g.createPattern(tile(ink, lvl), 'repeat');
  p.setTransform(g.getTransform().invertSelf().rotateSelf(SCREEN[ink]));
  return p;
}

// ---------------- 上墨 ----------------
// L = {b, o, m?}：藍版、橘版、（快取用的）遮罩
// o: {b: 藍濃度, o: 橘濃度, out: 刻線寬, stroke: true 時用 w 當筆寬, knock: false 時不挖掉底下}
function paint(L, build, o = {}) {
  const st = !!o.stroke, w = o.w || 0, out = o.out ?? 0;
  const shape = (g, extra) => { g.lineJoin = 'round'; g.lineCap = 'round'; build(g); if (!st) { g.fill(o.rule || 'nonzero'); if (extra > 0) { g.lineWidth = extra * 2; g.stroke(); } } else { g.lineWidth = w + extra * 2; g.stroke(); } };
  if (o.knock !== false) for (const g of [L.b, L.o]) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; shape(g, out); g.restore(); }
  if (L.m) { const g = L.m; g.save(); g.fillStyle = g.strokeStyle = '#000'; shape(g, out); g.restore(); }
  if (out > 0) { const g = L.b; g.save(); g.fillStyle = g.strokeStyle = INK.b; shape(g, out); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; shape(g, 0); g.restore(); }
  for (const ink of ['b', 'o']) if (o[ink]) { const g = L[ink]; g.save(); const s = tone(g, ink, o[ink]); g.fillStyle = g.strokeStyle = s; shape(g, 0); g.restore(); }
}
// 刻掉（露出紙）。layers: 'b' | 'o' | 'bo'
function carve(L, build, layers = 'b', strokeW = 0) {
  for (const k of layers) { const g = L[k]; g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineJoin = 'round'; build(g); if (strokeW) { g.lineWidth = strokeW; g.stroke(); } else g.fill(); g.restore(); }
}
// 在某個形狀裡面上墨（不挖底）
function inside(L, clipBuild, ink, d, fillBuild) {
  const g = L[ink]; g.save(); clipBuild(g); g.clip(); g.fillStyle = tone(g, ink, d); fillBuild(g); g.fill(); g.restore();
}
const each = (L, fn) => { fn(L.b); fn(L.o); if (L.m) fn(L.m); };

// ---------------- 紙、顆粒、版框 ----------------
function makePaper() {
  const c = new OffscreenCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = INK.paper; g.fillRect(0, 0, W, H);
  const s = new OffscreenCanvas(48, 27), sg = s.getContext('2d'), r = rng(11), id = sg.createImageData(48, 27);
  for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - .5) * 60; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  sg.putImageData(id, 0, 0);
  g.globalAlpha = 0.07; g.globalCompositeOperation = 'overlay'; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, H);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const d = g.getImageData(0, 0, W, H), p = d.data, r2 = rng(5);
  for (let i = 0; i < p.length; i += 4) { const n = (r2() - .5) * 14; p[i] += n; p[i + 1] += n; p[i + 2] += n * 1.1; }
  g.putImageData(d, 0, 0);
  const r3 = rng(9); g.lineCap = 'round';
  for (let i = 0; i < 2600; i++) { const x = r3() * W, y = r3() * H, a = r3() * 6.3, l = 4 + r3() * 18; g.strokeStyle = r3() < .5 ? 'rgba(120,100,70,0.10)' : 'rgba(255,255,250,0.22)'; g.lineWidth = .6 + r3(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + .4) * l * .5, y + Math.sin(a + .4) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  // 紙的邊緣稍暗
  const gr = g.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.15); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,70,40,0.16)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}
function makeGrain() {
  const N = 512, c = new OffscreenCanvas(N, N), g = c.getContext('2d'), id = g.createImageData(N, N), p = id.data, r = rng(77);
  const lo = new Float32Array(17 * 17); for (let i = 0; i < lo.length; i++) lo[i] = r();
  const Q = (i, j) => lo[(j % 16) * 17 + (i % 16)]; const L = (x, y) => { const gx = x / N * 16, gy = y / N * 16, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, a = Q(i, j), b = Q(i + 1, j), c2 = Q(i, j + 1), d = Q(i + 1, j + 1); const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(a, b, sx), lerp(c2, d, sx), sy); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, blot = L(x, y), sp = r(); let a = Math.max(0, blot - .6) * 110; if (sp < .02 + blot * .018) a = 200 + sp * 1000; p[i + 3] = Math.min(255, a); }
  g.putImageData(id, 0, 0);
  return c;
}
function makeBorder() {
  const c = new OffscreenCanvas(W, H), g = c.getContext('2d'), r = rng(3), m = 30, pts = [];
  const edge = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14); for (let i = 0; i < n; i++) { const u = i / n; pts.push([lerp(x0, x1, u) + (r() - .5) * 4, lerp(y0, y1, u) + (r() - .5) * 4]); } };
  edge(m, m, W - m, m); edge(W - m, m, W - m, H - m); edge(W - m, H - m, m, H - m); edge(m, H - m, m, m);
  g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); g.fill('evenodd');
  return c;
}

// ---------------- 地形 ----------------
export function groundY(x) {
  let y = 806 + 6 * Math.sin(x / 150) + 4 * Math.sin(x / 61 + 1);
  if (x < 420) y += (420 - x) * (420 - x) * 0.0005;
  if (x > 1240) { const d = x - 1240; y += 0.00058 * d * d; }
  return y;
}

// ---------------- 天空（快取） ----------------
const MOON = [1590, 196, 60];
function skyDensity(x, y, night = true) {
  let d = night ? lerp(1.25, 0.28, clamp(y / 700)) : lerp(0.32, 0.04, clamp(y / 700));
  const dm = Math.hypot(x - MOON[0], y - MOON[1]); d -= (night ? 0.38 : 0.3) * Math.exp(-dm * dm / (2 * 240 * 240));
  d += 0.05 * Math.sin(x / 210 + y / 90) * Math.sin(y / 130);
  return d;
}
// opts.night=false 給白天的鏡頭用：天空變淡、橘色變多、月亮換成太陽
export function drawSky(L, opts = {}) {
  const night = opts.night ?? true;
  const halfDots = (g, ink, ang, dens) => {
    const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); g.fillStyle = INK[ink];
    for (let i = -140; i < 260; i++) for (let j = -260; j < 160; j++) {
      const u = i * CELL, v = j * CELL, x = u * c - v * s, y = u * s + v * c;
      if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
      const d = dens(x, y); if (d <= 0.02) continue;
      if (d >= 0.97) { g.fillRect(x - 5.6, y - 5.6, 11.2, 11.2); continue; }
      g.beginPath(); g.arc(x, y, CELL * Math.sqrt(Math.min(d, 1) / Math.PI) * (d > .8 ? 1.08 : 1), 0, 7); g.fill();
    }
  };
  halfDots(L.b, 'b', SCREEN.b, (x, y) => skyDensity(x, y, night));
  halfDots(L.o, 'o', SCREEN.o, (x, y) => (night ? 0.32 * smooth((y - 470) / 260) : 0.12 + 0.3 * smooth((y - 300) / 400)) * (0.75 + 0.25 * Math.sin(x / 300)));
  const [mx, my, mr] = MOON;
  if (!night) { paint(L, g => blob(g, wob(ell(mx, my, mr + 10, mr + 10, 26), 4, 1)), { o: 1 }); carve(L, g => { g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.moveTo(mx + Math.cos(a) * (mr + 30), my + Math.sin(a) * (mr + 30)); g.lineTo(mx + Math.cos(a) * (mr + 70), my + Math.sin(a) * (mr + 70)); } }, 'b', 4); return; }
  // 月亮：挖空＋暗面網點＋刻出來的同心光圈
  paint(L, g => blob(g, wob(ell(mx, my, mr + 8, mr + 8, 26), 4, 1)), {});
  inside(L, g => { g.beginPath(); g.arc(mx, my, mr, 0, 7); }, 'b', 0.6, g => { g.beginPath(); g.arc(mx - mr * 0.42, my + mr * 0.2, mr * 0.98, 0, 7); });
  carve(L, g => { g.beginPath(); for (const [rr, a0, a1] of [[mr + 34, 0.2, 2.6], [mr + 34, 3.2, 5.9], [mr + 62, 0.9, 2.3], [mr + 62, 3.6, 5.2], [mr + 95, 1.3, 2.0], [mr + 95, 4.0, 4.7]]) { g.moveTo(mx + Math.cos(a0) * rr, my + Math.sin(a0) * rr); g.arc(mx, my, rr, a0, a1); } }, 'b', 3);
}

// ---------------- 遠山（快取） ----------------
function ridge(x, base, amp, f, ph) { return base - amp * (0.55 * Math.abs(Math.sin(x / f + ph)) + 0.3 * Math.sin(x / (f * .37) + ph * 2) + 0.15 * Math.sin(x / (f * .13) + ph)); }
function drawRanges(L) {
  const far = [], near = [];
  for (let x = -20; x <= W + 20; x += 16) { far.push([x, ridge(x, 690, 70, 260, 1.3)]); near.push([x, ridge(x, 752, 52, 170, 4.1)]); }
  paint(L, g => { poly(g, [...far, [W + 20, H], [-20, H]]); g.closePath(); }, { b: 0.25, o: 0.4 });
  carve(L, g => { g.beginPath(); for (let i = 1; i < far.length - 1; i += 1) { const [x, y] = far[i]; if (far[i - 1][1] > y && i % 2) { gouge(g, x, y + 3, x + 22, y + 10, 1.4); } } }, 'bo');
  // 山谷霧（紙色帶）
  paint(L, g => { g.beginPath(); g.moveTo(-20, 735); for (let x = -20; x <= W + 20; x += 40) g.lineTo(x, 728 + 8 * Math.sin(x / 90)); for (let x = W + 20; x >= -20; x -= 40) g.lineTo(x, 748 + 6 * Math.sin(x / 70 + 2)); g.closePath(); }, {});
  paint(L, g => { poly(g, [...near, [W + 20, H], [-20, H]]); g.closePath(); }, { b: 0.85, o: 0.1 });
  const r = rng(21);
  carve(L, g => { g.beginPath(); for (let i = 0; i < 160; i++) { const x = r() * W, y0 = ridge(x, 752, 52, 170, 4.1); const y = y0 + 8 + r() * 50; gouge(g, x, y, x + 18 + r() * 26, y + 2, 1.3); } }, 'b');
}

// ---------------- 山頂（快取） ----------------
function drawSummit(L) {
  const top = []; for (let x = -20; x <= W + 20; x += 8) top.push([x, groundY(x)]);
  paint(L, g => { poly(g, [...top, [W + 20, H + 20], [-20, H + 20]]); g.closePath(); }, { b: 1, o: 0.12 });
  const r = rng(33);
  // 沿著地形的刀痕：越靠近稜線越密（月光照到）
  carve(L, g => {
    g.beginPath();
    for (let row = 0; row < 26; row++) {
      const dep = 10 + row * row * 0.55 + row * 6;
      const n = Math.max(6, 70 - row * 2.4);
      for (let i = 0; i < n; i++) {
        const x = r() * (W + 40) - 20, y = groundY(x) + dep + r() * 6;
        const len = Math.max(10, 64 - row * 2) * (0.5 + r()), sl = (groundY(x + len) - groundY(x));
        const w = Math.max(0.5, 2.6 - row * 0.09) * (0.6 + r() * .6);
        if (row < 4) { const hh = 8 + r() * 10; gouge(g, x, y, x + 3 + r() * 5, y - hh * 0.2 + hh, 1.2); }
        else if (r() < 0.8 - row * 0.03) gouge(g, x, y, x + len, y + sl, w * 0.8);
      }
    }
  }, 'b');
  // 稜線受光
  carve(L, g => { g.beginPath(); for (let x = 140; x < W; x += 6) { const y = groundY(x) + 5; x === 140 ? g.moveTo(x, y) : g.lineTo(x, y); } }, 'b', 1.5);
  // 石頭滾下去的溝
  carve(L, g => { g.beginPath(); for (let k = 0; k < 2; k++) { const off = 16 + k * 14; g.moveTo(1150, groundY(1150) + off); for (let x = 1150; x <= W; x += 10) g.lineTo(x, groundY(x) + off + (x - 1150) * 0.05 * k); } }, 'b', 3);
  // 小碎石
  for (let i = 0; i < 26; i++) { const x = 60 + r() * 1820, y = groundY(x) + 14 + r() * 90, s = 3 + r() * 6; paint(L, g => blob(g, wob(ell(x, y, s * 1.4, s * .8, 8), i, 1.2)), { out: 2, b: 0.4 }); }
  // 稜線上的草
  for (let i = 0; i < 46; i++) { const x = r() * W, y = groundY(x) + 2, h = 10 + r() * 22, lean = (r() - .5) * 0.7; paint(L, g => { g.beginPath(); gouge(g, x, y, x + Math.sin(lean) * h, y - Math.cos(lean) * h, 2.2); }, { b: 1, o: 0.12 }); }
}

// ---------------- 每格元素 ----------------
function drawStars(L, t) {
  const r = rng(101), tb = Math.floor(t * 12) / 12;
  carve(L, g => {
    g.beginPath();
    for (let i = 0; i < 120; i++) {
      const x = 50 + r() * 1820, y = 40 + r() * r() * 520, sz = 1.8 + r() * r() * 3.6, ph = r() * 6.3, sp = 1.5 + r() * 3;
      if (Math.hypot(x - MOON[0], y - MOON[1]) < 150) continue;
      const tw = 0.55 + 0.45 * Math.sin(tb * sp + ph), s = sz * tw;
      if (sz > 3.6) { const k = s * 3.4; g.moveTo(x - k, y); g.quadraticCurveTo(x, y, x, y - k); g.quadraticCurveTo(x, y, x + k, y); g.quadraticCurveTo(x, y, x, y + k); g.quadraticCurveTo(x, y, x - k, y); }
      else { g.moveTo(x + s, y); g.arc(x, y, s, 0, 7); }
    }
  }, 'bo');
}
function drawClouds(L, t) {
  const tb = Math.floor(t * 12) / 12;
  for (const [cx, cy, len, th, sp, sd] of [[1300, 300, 620, 26, 14, 1], [380, 210, 480, 18, 9, 2], [900, 470, 700, 16, 18, 3]]) {
    const x0 = cx + tb * sp, pts = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push([x0 - len / 2 + u * len, cy - Math.sin(u * Math.PI) * th * (0.8 + 0.4 * Math.sin(i * 1.7 + sd))]); }
    for (let i = 12; i >= 0; i--) { const u = i / 12; pts.push([x0 - len / 2 + u * len, cy + Math.sin(u * Math.PI) * th * 0.35]); }
    paint(L, g => blob(g, wob(pts, sd * 50 + Math.floor(t * 12) % 3, 1.2)), { b: 0.34 });
    carve(L, g => { g.beginPath(); for (let k = 0; k < 4; k++) gouge(g, x0 - len * 0.3 + k * len * 0.15, cy - th * 0.3 + k % 2 * 4, x0 - len * 0.18 + k * len * 0.15, cy - th * 0.32 + k % 2 * 4, 1.3); }, 'b');
  }
}
function drawTownLights(L, t) {
  const r = rng(55), tb = Math.floor(t * 12);
  for (let i = 0; i < 70; i++) {
    const x = 120 + r() * 1700, y = 742 + r() * 50, s = 1.6 + r() * 2.2, f = r(), on = !(f < 0.12 && ((tb + i) % 9 < 3));
    if (!on) continue;
    paint(L, g => { g.beginPath(); g.rect(x - s, y - s * 0.8, s * 2, s * 1.6); }, f < 0.75 ? { o: 1 } : {});
  }
}

// ---------------- 石頭（可帶參數） ----------------
// p: {x, y(地面), r, labels:[文字...], boil, seed, light: 0..1 右上受光量}
export function drawBoulder(L, p) {
  const { x, r } = p, cy = p.y - r * 0.9, bs = p.boil || 0;
  const pts = wob(ell(x, cy, r * 1.04, r, 30), p.seed || 7, r * 0.03).map(([px, py]) => [px, Math.min(py, p.y + 4)]);
  const shape = wob(pts, bs * 13 + 1, 0.9);
  paint(L, g => blob(g, shape), { out: 5, b: 0.75 });
  // 陰影面（左下）實墨＋橘網點疊出暗部
  inside(L, g => blob(g, shape), 'b', 1, g => { g.beginPath(); g.rect(x - r * 2, cy - r * 2, r * 4, r * 4); g.moveTo(x + r * 0.32 + r * 1.08, cy - r * 0.3); g.arc(x + r * 0.32, cy - r * 0.3, r * 1.08, 0, 7, true); });
  inside(L, g => blob(g, shape), 'o', 0.25, g => { g.beginPath(); g.rect(x - r * 2, cy - r * 2, r * 4, r * 4); g.moveTo(x + r * 0.2 + r * 1.2, cy - r * 0.2); g.arc(x + r * 0.2, cy - r * 0.2, r * 1.2, 0, 7, true); });
  // 受光面刀痕：沿著輪廓的弧
  const rr = rng(p.seed || 7);
  carve(L, g => {
    g.save(); blob(g, shape); g.clip(); g.beginPath();
    for (let i = 0; i < 46; i++) {
      const a = -2.0 + rr() * 2.3, inset = 10 + rr() * rr() * r * 0.55, len = 0.12 + rr() * 0.22;
      const rad = r - inset, x1 = x + Math.cos(a) * rad, y1 = cy + Math.sin(a) * rad, x2 = x + Math.cos(a + len) * rad, y2 = cy + Math.sin(a + len) * rad;
      gouge(g, x1, y1, x2, y2, Math.max(0.8, 3.4 - inset / 30), -1.5);
    }
    // 裂痕
    gouge(g, x - r * 0.62, cy + r * 0.12, x - r * 0.35, cy + r * 0.3, 1.3); gouge(g, x - r * 0.35, cy + r * 0.3, x - r * 0.38, cy + r * 0.55, 1.1);
    gouge(g, x + r * 0.5, cy - r * 0.62, x + r * 0.3, cy - r * 0.42, 1.2);
    g.fill(); g.restore();
  }, 'b');
  // 失敗次數的刻痕（正字記號那樣的五劃一組）
  carve(L, g => {
    g.beginPath();
    for (let k = 0; k < 3; k++) { const bx = x - r * 0.78 + k * 30, by = cy + r * 0.12 + k * 8; for (let j = 0; j < 4; j++) { g.moveTo(bx + j * 6, by); g.lineTo(bx + j * 6 + 1, by + 24); } g.moveTo(bx - 4, by + 18); g.lineTo(bx + 24, by + 5); }
  }, 'b', 2.4);
  // 用橘色油漆寫上去的字
  const labs = p.labels || [];
  labs.forEach((s, i) => {
    const lx = x - r * 0.06 + i * r * 0.1, ly = cy - r * 0.2 + i * r * 0.56, rot = i ? 0.05 : -0.07, fs = Math.round(r * 0.36);
    for (const g of [L.b, L.o]) { g.save(); g.translate(lx, ly); g.rotate(rot); g.font = `700 ${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.globalCompositeOperation = 'destination-out'; g.lineWidth = 12; g.strokeText(s, 0, 0); g.fillText(s, 0, 0); g.restore(); }
    const g = L.o; g.save(); g.translate(lx, ly); g.rotate(rot); g.font = `700 ${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK.o; g.fillText(s, 0, 0);
    // 油漆滴
    g.lineCap = 'round'; g.strokeStyle = INK.o; g.lineWidth = 4; const w = g.measureText(s).width;
    g.beginPath(); g.moveTo(-w * 0.28, fs * 0.36); g.lineTo(-w * 0.28, fs * 0.36 + 12 + i * 6); g.moveTo(w * 0.33, fs * 0.38); g.lineTo(w * 0.33, fs * 0.38 + 7); g.stroke();
    g.restore();
  });
}
// 前景/中景的一般石頭
export function drawRock(L, p) {
  const { x, y, w, h, seed } = p, r = rng(seed);
  const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10, a = Math.PI + u * Math.PI; pts.push([x + Math.cos(a) * w / 2 * (0.9 + r() * .2), y + Math.sin(a) * h * (0.85 + r() * .25) * (0.75 + 0.25 * Math.sin(u * Math.PI))]); }
  pts.push([x + w / 2, y + 30], [x - w / 2, y + 30]);
  const sh = wob(pts, (p.boil || 0) * 17 + seed, 0.8);
  paint(L, g => blob(g, sh), { out: 5, b: p.d ?? 0.7, o: p.od || 0 });
  carve(L, g => { g.save(); blob(g, sh); g.clip(); g.beginPath(); for (let i = 0; i < 22; i++) { const a = -2.4 + r() * 1.9, ins = 6 + r() * h * 0.35; const x1 = x + Math.cos(a) * (w / 2 - ins), y1 = y + Math.sin(a) * (h - ins * 1.4); gouge(g, x1, y1, x1 + 16 + r() * 20, y1 + 4 - r() * 8, 1.4 + r()); } g.fill(); g.restore(); }, 'b');
  inside(L, g => blob(g, sh), 'b', 1, g => { g.beginPath(); g.rect(x - w, y - h * 2, w * 2, h * 3); g.moveTo(x + w * 0.2 + w * 0.62, y - h * 0.55); g.ellipse(x + w * 0.2, y - h * 0.55, w * 0.62, h * 0.85, 0, 0, 7, true); });
}

// ---------------- 阿哲（可帶參數） ----------------
// P: {mode:'day'|'night', x, y, s, f(朝向 ±1), crouch, lean, bob, walk, phase, headTilt,
//     armF:{sh,el,over}, armB:{sh,el,over}, eye:{open,px,py}, brow, mouth:{type,open},
//     hood(0..1), swing, breath, light(手電筒開), sweat(0..1), boil, ground(fn), cam, out(回傳錨點)}
function ik(h, ft, a, b) {
  const dx = ft[0] - h[0], dy = ft[1] - h[1]; let d = Math.hypot(dx, dy); d = clamp(d, Math.abs(a - b) + 1, a + b - 0.5);
  const A = Math.acos((a * a + d * d - b * b) / (2 * a * d)), base = Math.atan2(dy, dx);
  const k1 = [h[0] + Math.cos(base - A) * a, h[1] + Math.sin(base - A) * a], k2 = [h[0] + Math.cos(base + A) * a, h[1] + Math.sin(base + A) * a];
  return k1[0] > k2[0] ? k1 : k2;
}
export function drawZhe(L, P) {
  const day = P.mode === 'day', bs = P.boil || 0, seed0 = day ? 1000 : 2000;
  const Wb = (pts, k, a = 1.1) => wob(pts, seed0 + k * 37 + bs * 7919, a);
  const skin = day ? { o: 0.12 } : { b: 0.1 };
  const lean = P.lean || 0, crouch = P.crouch || 0, br = P.breath || 0;
  const pants = day ? 0.45 : 0.6, cloth = day ? { o: 1 } : { b: 0.88 };
  const ls = (P.f || 1) > 0 ? 1 : -1; // 月光在局部座標的哪一側
  const gs = L.m ? [L.b, L.o, L.m] : [L.b, L.o];
  const push = fn => gs.forEach(g => { g.save(); fn(g); });
  const pop = () => gs.forEach(g => g.restore());
  const here = (x, y) => { const p = new DOMPoint(x, y).matrixTransform(L.b.getTransform()); return P.cam ? new DOMPoint(p.x, p.y).matrixTransform(P.cam.inverse()) : p; };
  const out = P.out || {};
  push(g => { g.translate(P.x, P.y); g.scale((P.f || 1) * P.s, P.s); });
  const ground = P.ground || (() => 0);
  // ---- 骨架 ----
  let fFx = 16 + crouch * 22, fBx = -14 - crouch * 26, liftF = 0, liftB = 0;
  const hip = [0, -186 + crouch * 92 + (P.bob || 0)];
  if (P.walk) { const ph = P.phase, A = 32 * P.walk; fFx += A * Math.sin(ph); fBx -= A * Math.sin(ph); liftF = Math.max(0, Math.cos(ph)) * 16 * P.walk; liftB = Math.max(0, -Math.cos(ph)) * 16 * P.walk; hip[1] += -Math.abs(Math.cos(ph)) * 4 * P.walk + 4 * P.walk; }
  const gF = ground(fFx), gB = ground(fBx);
  hip[1] += Math.max(gF, gB) * 0.5 + Math.min(gF, gB) * 0.5;
  const fF = [fFx, gF - liftF], fB = [fBx, gB - liftB];
  // ---- 腳 ----
  const leg = (ft, back) => {
    const k = ik(hip, ft, 96, 96), dx = ft[0] - k[0], dy = ft[1] - k[1], l = Math.hypot(dx, dy) || 1, an = [k[0] + dx / l * 96, k[1] + dy / l * 96];
    paint(L, g => poly(g, Wb([hip, k, [an[0], an[1] - 10]], back ? 3 : 4, 0.8)), { stroke: 1, w: day ? 34 : 38, out: 4, b: pants + (back ? 0.15 : 0) });
    if (!day) carve(L, g => { g.beginPath(); gouge(g, k[0] + ls * 8, k[1] - 30, k[0] + ls * 10, k[1] + 10, 1.4); }, 'b');
    if (day) { // 球鞋：紙白＋橘鞋底
      const sh = Wb([[an[0] - 16, an[1] - 14], [an[0] + 4, an[1] - 22], [an[0] + 30, an[1] - 8], [an[0] + 36, an[1] + 2], [an[0] + 30, an[1] + 8], [an[0] - 18, an[1] + 8]], back ? 5 : 6, 0.8);
      paint(L, g => blob(g, sh), { out: 4, b: back ? 0.15 : 0 });
      paint(L, g => { g.beginPath(); g.moveTo(an[0] - 18, an[1] + 4); g.lineTo(an[0] + 34, an[1] + 4); }, { stroke: 1, w: 5, o: 1, knock: false });
      paint(L, g => { g.beginPath(); g.moveTo(an[0] + 2, an[1] - 14); g.lineTo(an[0] + 14, an[1] - 6); }, { stroke: 1, w: 2.5, b: 1, knock: false });
    } else { // 拖鞋：露出腳踝
      paint(L, g => blob(g, Wb(ell(an[0] - 2, an[1] - 8, 11, 9, 10), back ? 7 : 8, 0.6)), { out: 3, ...skin });
      const sh = Wb([[an[0] - 18, an[1] + 1], [an[0] + 6, an[1] - 10], [an[0] + 30, an[1] - 6], [an[0] + 36, an[1] + 4], [an[0] - 18, an[1] + 8]], back ? 9 : 10, 0.8);
      paint(L, g => blob(g, sh), { out: 3, b: 1 });
    }
  };
  // ---- 手臂（世界角度，局部座標要加上 lean）----
  const arm = (A, front) => {
    const sh = front ? [8, -108 - br * 2] : [-12, -112 - br * 2], a1 = A.sh + lean, a2 = A.el || 0;
    const el = [sh[0] + Math.sin(a1) * 70, sh[1] + Math.cos(a1) * 70], wr = [el[0] + Math.sin(a1 + a2) * 64, el[1] + Math.cos(a1 + a2) * 64];
    const dk = front ? 0 : 0.12;
    if (day) {
      paint(L, g => poly(g, Wb([sh, el, wr], front ? 11 : 12, 0.6)), { stroke: 1, w: 19, out: 4, o: 0.12 + dk });
      paint(L, g => poly(g, [sh, [lerp(sh[0], el[0], .55), lerp(sh[1], el[1], .55)]]), { stroke: 1, w: 31, out: 4, o: 1, b: front ? 0 : 0.25 });
      if (!front) { // 手錶
        paint(L, g => { g.beginPath(); const u = 0.82; g.moveTo(lerp(el[0], wr[0], u - .06), lerp(el[1], wr[1], u - .06)); g.lineTo(lerp(el[0], wr[0], u + .04), lerp(el[1], wr[1], u + .04)); }, { stroke: 1, w: 22, out: 2, b: 1 });
      }
    } else {
      paint(L, g => poly(g, Wb([sh, el, wr], front ? 13 : 14, 0.6)), { stroke: 1, w: 28, out: 4, b: 0.7 + dk * 1.5 });
      paint(L, g => { g.beginPath(); const u = 0.9; g.moveTo(lerp(el[0], wr[0], u - .08), lerp(el[1], wr[1], u - .08)); g.lineTo(lerp(el[0], wr[0], u), lerp(el[1], wr[1], u)); }, { stroke: 1, w: 30, out: 2, b: 1 });
    }
    const dir = a1 + a2, hx = wr[0] + Math.sin(dir) * 8, hy = wr[1] + Math.cos(dir) * 8;
    if (A.prop === 'flashlight') {
      push(g => { g.translate(hx, hy); g.rotate(Math.atan2(Math.cos(dir), Math.sin(dir))); });
      paint(L, g => { g.beginPath(); g.roundRect(-14, -9, 52, 18, 4); }, { out: 4, b: 1 });
      paint(L, g => { g.beginPath(); g.moveTo(38, -13); g.lineTo(56, -15); g.lineTo(56, 15); g.lineTo(38, 13); g.closePath(); }, { out: 4, o: 1 });
      paint(L, g => { g.beginPath(); g.moveTo(10, -9); g.lineTo(10, 9); }, { stroke: 1, w: 5, o: 1, knock: false });
      if (P.light) carve(L, g => { g.beginPath(); g.ellipse(57, 0, 5, 14, 0, 0, 7); }, 'b');
      out.tip = here(60, 0);
      pop();
    }
    if (A.prop === 'phone') {
      push(g => { g.translate(hx, hy - 6); g.rotate(-0.25 + lean * 0.3); });
      paint(L, g => { g.beginPath(); g.roundRect(-12, -24, 24, 44, 5); }, { out: 3, b: 1 });
      paint(L, g => { g.beginPath(); g.arc(-5, -16, 3, 0, 7); }, { o: 1 });
      out.phone = here(14, -6);
      pop();
    }
    paint(L, g => blob(g, Wb(ell(hx, hy, 12, 11, 10, dir), front ? 15 : 16, 0.6)), { out: 3, ...skin, ...(front ? {} : day ? { o: 0.25 } : { b: 0.3 }) });
    if (front) out.hand = here(hx, hy);
  };
  const drawArm = (A, front, layer) => { if ((A.over || 0) === layer) arm(A, front); };
  // ---- 開始畫 ----
  push(g => { g.translate(hip[0], hip[1]); g.rotate(lean); });
  drawArm(P.armB, false, 0);
  pop();
  leg(fB, true); leg(fF, false);
  push(g => { g.translate(hip[0], hip[1]); g.rotate(lean); });
  // 身體
  const tp = day ? [[-30, 6], [-34, -58], [-36, -106 - br * 2], [-22, -124 - br * 2], [16, -124 - br * 2], [36, -104 - br], [38, -60], [32, 6]]
    : [[-38, 10], [-42, -58], [-42, -108 - br * 2], [-24, -128 - br * 2], [18, -128 - br * 2], [40, -106 - br], [44, -58], [38, 10]];
  const torso = Wb(tp, 1, 1);
  paint(L, g => blob(g, torso), { out: 4, ...cloth });
  // 背光面：疊藍網點
  inside(L, g => blob(g, torso), 'b', day ? 0.3 : 1, g => { g.beginPath(); g.ellipse(-ls * 46, -50, 30, 90, 0, 0, 7); });
  // 受光面刀痕
  carve(L, g => { g.save(); blob(g, torso); g.clip(); g.beginPath(); for (let i = 0; i < 6; i++) gouge(g, ls * (28 + (i % 2) * 5), -20 - i * 15, ls * (33 + (i % 2) * 4), -6 - i * 15, 1.4); g.fill(); g.restore(); }, day ? 'o' : 'b');
  if (day) { // 胸前的太陽圖案
    paint(L, g => { g.beginPath(); g.arc(12, -78, 9, 0, 7); }, { b: 1, knock: false });
    paint(L, g => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.moveTo(12 + Math.cos(a) * 13, -78 + Math.sin(a) * 13); g.lineTo(12 + Math.cos(a) * 19, -78 + Math.sin(a) * 19); } }, { stroke: 1, w: 3, b: 1, knock: false });
    paint(L, g => { g.beginPath(); g.moveTo(-30, 2); g.lineTo(32, 2); }, { stroke: 1, w: 3, b: 1, knock: false });
  } else { // 帽T：月亮圖案、口袋
    carve(L, g => { g.beginPath(); g.arc(14, -82, 10, 0, 7); g.moveTo(20 + 9, -86); g.arc(20, -86, 9, 0, 7, true); }, 'b');
    paint(L, g => curve(g, [[-26, -14], [-20, -40], [6, -42], [30, -40], [34, -14]]), { stroke: 1, w: 3.5, b: 1, knock: false });
    paint(L, g => { g.beginPath(); g.moveTo(-36, 0); g.lineTo(38, 0); }, { stroke: 1, w: 9, b: 1, knock: false });
  }
  pop();
  // 手臂在身體前（over=1）
  push(g => { g.translate(hip[0], hip[1]); g.rotate(lean); });
  drawArm(P.armB, false, 1);
  // 脖子＋頭
  paint(L, g => { g.beginPath(); g.moveTo(2, -118); g.lineTo(5, -142); }, { stroke: 1, w: 22, out: 3, ...skin });
  push(g => { g.translate(4, -130 - br * 2); g.rotate((P.headTilt || 0) - lean * 0.5); g.translate(2, -56); });
  drawHead(L, P, day, Wb, skin, ls, out, here);
  pop();
  drawArm(P.armB, false, 2);
  drawArm(P.armF, true, 0); drawArm(P.armF, true, 1);
  pop();
  pop();
  return out;
}
function drawHead(L, P, day, Wb, skin, ls, out, here) {
  const h = day ? 0 : (P.hood ?? 1), E = P.eye || {}, open = E.open ?? 1, px = E.px || 0, py = E.py || 0, pitch = (P.headTilt || 0) * 10;
  // 帽兜後半
  if (!day) { const cx = lerp(-44, -8, h), cy = lerp(50, -4, h), rx = lerp(40, 68, h), ry = lerp(24, 72, h); paint(L, g => blob(g, Wb(ell(cx, cy, rx, ry, 18), 20, 1)), { out: 4, b: 0.75 }); }
  // 頭
  const hp = ell(0, 0, 52, 57, 24).map(([x, y]) => { const a = Math.atan2(y, x); const k = (a > 0.2 && a < 1.5) ? 1.07 : 1; return [x * k, y * k]; });
  const head = Wb(hp, 21, 0.7);
  paint(L, g => blob(g, head), { out: 4, ...skin });
  // 耳朵
  paint(L, g => blob(g, Wb(ell(-12, 6, 10, 13, 10), 22, 0.5)), { out: 3, ...skin });
  paint(L, g => curve(g, [[-14, 0], [-8, 4], [-12, 12]]), { stroke: 1, w: 2.5, b: 1, knock: false });
  // 夜晚：鬍渣＋帽兜陰影；白天：腮紅
  if (day) inside(L, g => blob(g, head), 'o', 0.4, g => { g.beginPath(); g.ellipse(30, 20, 12, 8, 0, 0, 7); });
  else { inside(L, g => blob(g, head), 'b', 0.35, g => { g.beginPath(); g.ellipse(34, 44, 30, 18, 0.3, 0, 7); }); if (h > 0.3) inside(L, g => blob(g, head), 'b', 0.4, g => { g.beginPath(); g.ellipse(-6, -50, 70, 30 * h, 0, 0, 7); }); }
  // 眼睛
  const eyes = [[18, -4 + pitch, 1], [44, -5 + pitch, 0.68]];
  const ry = 8.5 * clamp(open, 0.05, 1.3), pr = open > 1.1 ? 3.2 : 4.6;
  for (const [ex, ey, sx] of eyes) {
    const wbuild = g => { g.beginPath(); g.ellipse(ex, ey, 8.5 * sx, ry, 0, 0, 7); };
    paint(L, wbuild, {});
    const g = L.b; g.save(); wbuild(g); g.clip(); g.fillStyle = INK.b; g.beginPath(); g.arc(ex + px * 4.5 * sx, ey + py * 3.5, pr, 0, 7); g.fill(); g.restore();
    if (open < 0.95) paint(L, g => { g.beginPath(); g.ellipse(ex, ey - ry + 1, 9.5 * sx, 2.5, 0, Math.PI, 0); }, { stroke: 1, w: 3.5, b: 1, knock: false });
    if (!day) paint(L, g => curve(g, [[ex - 7 * sx, ey + 11], [ex, ey + 15], [ex + 7 * sx, ey + 11]]), { stroke: 1, w: 2.2, b: 1, knock: false });
  }
  // 眼鏡
  paint(L, g => { g.beginPath(); g.ellipse(18, -4 + pitch, 15, 15, 0, 0, 7); g.moveTo(44 + 11, -5 + pitch); g.ellipse(44, -5 + pitch, 10.5, 15, 0, 0, 7); g.moveTo(33, -7 + pitch); g.quadraticCurveTo(31, -11 + pitch, 34, -8 + pitch); g.moveTo(3, -6 + pitch); g.lineTo(-10, -2); }, { stroke: 1, w: 3.6, b: 1, knock: false });
  carve(L, g => { g.beginPath(); gouge(g, 24, -13 + pitch, 28, -7 + pitch, 1.2); gouge(g, 47, -14 + pitch, 50, -9 + pitch, 1); }, 'bo');
  // 眉毛
  const bw = P.brow || 0;
  paint(L, g => { g.beginPath(); g.moveTo(8, -25 + pitch - bw * 4 + bw * 2); g.lineTo(28, -27 + pitch - bw * 7 - (bw < 0 ? bw * 6 : 0)); g.moveTo(38, -27 + pitch - bw * 7 - (bw < 0 ? bw * 6 : 0)); g.lineTo(52, -24 + pitch - bw * 3); }, { stroke: 1, w: 4.5, b: 1, knock: false });
  // 鼻子
  paint(L, g => curve(g, [[51, -2 + pitch], [60, 10 + pitch], [50, 13 + pitch]]), { stroke: 1, w: 3, b: 1, knock: false });
  // 痣（兩個阿哲都有）
  paint(L, g => { g.beginPath(); g.arc(10, 18 + pitch, 2.4, 0, 7); }, { b: 1, knock: false });
  // 嘴
  const M = P.mouth || {}, mo = M.open || 0, my = 30 + pitch;
  if (M.type === 'talk' || M.type === 'o' || M.type === 'shout') {
    const rx = M.type === 'shout' ? 11 : M.type === 'o' ? 5 : 8, ryy = M.type === 'shout' ? 5 + 9 * mo : 1.5 + 8 * mo;
    paint(L, g => { g.beginPath(); g.ellipse(38, my + ryy * 0.3, rx, ryy, 0, 0, 7); }, { out: 1.5, b: 1 });
  } else if (M.type === 'worry') paint(L, g => curve(g, [[30, my + 2], [34, my - 1], [38, my + 1], [42, my - 1], [46, my + 1]]), { stroke: 1, w: 3, b: 1, knock: false });
  else paint(L, g => curve(g, [[30, my], [38, my + 1], [46, my - 1]]), { stroke: 1, w: 3.2, b: 1, knock: false });
  // 汗
  if (P.sweat > 0) { const sy = -30 + P.sweat * 30; paint(L, g => { g.beginPath(); g.moveTo(-2, sy - 12); g.quadraticCurveTo(5, sy - 1, 0, sy + 4); g.quadraticCurveTo(-7, sy - 1, -2, sy - 12); }, { out: 2 }); }
  // 頭髮（同一款髮型；夜晚比較亂）
  const messy = day ? 0 : 1, hair = [];
  for (let i = 0; i <= 14; i++) { const a = Math.PI * (0.78 + i / 14 * 1.02), rr = 61 + 3 * Math.sin(i / 14 * Math.PI) + (messy && i % 2 ? 5 : 0); hair.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  hair.push([44, -30], [38, -36 - messy * 4], [32, -21 - messy * 3], [22, -33], [12, -23 - messy * 4], [2, -35], [-12, -26], [-28, -10], [-36, 14], [-42, 30]);
  const hs = Wb(hair, 30, 1);
  paint(L, g => blob(g, hs), { out: 3, b: 1 });
  carve(L, g => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = Math.PI * (1.25 + i * 0.1) + (ls < 0 ? -0.35 : 0), r1 = 50 - i % 2 * 6; gouge(g, Math.cos(a) * r1, Math.sin(a) * r1, Math.cos(a + 0.22) * (r1 - 4), Math.sin(a + 0.22) * (r1 - 4), 1.5); } }, 'b');
  // 帽兜前緣
  if (!day) {
    const a0 = Math.PI * lerp(1.05, 1.72, h), a1 = Math.PI * lerp(0.55, 0.74, h), cx = lerp(-18, 0, h), cy = lerp(40, 0, h), R0 = lerp(46, 70, h), R1 = lerp(32, 56, h), pts = [];
    for (let i = 0; i <= 12; i++) { const a = lerp(a0, a1, i / 12); pts.push([cx + Math.cos(a) * R0, cy + Math.sin(a) * R0]); }
    for (let i = 12; i >= 0; i--) { const a = lerp(a0, a1, i / 12); pts.push([cx + Math.cos(a) * R1, cy + Math.sin(a) * R1]); }
    const hd = Wb(pts, 40, 1);
    paint(L, g => blob(g, hd), { out: 4, b: 0.75 });
    carve(L, g => { g.save(); blob(g, hd); g.clip(); g.beginPath(); for (let i = 1; i < 6; i++) { const a = lerp(a0, a1, i / 7); gouge(g, cx + Math.cos(a) * (R0 - 5), cy + Math.sin(a) * (R0 - 5), cx + Math.cos(a + .12) * (R0 - 6), cy + Math.sin(a + .12) * (R0 - 6), 1.3); } g.fill(); g.restore(); }, 'b');
    // 帽繩
    const sw = P.swing || 0;
    for (const [sx, sy] of [[lerp(-6, 30, h), lerp(62, 52, h)], [lerp(-18, 14, h), lerp(64, 56, h)]]) {
      const ex = sx + Math.sin(sw) * 40, ey = sy + Math.cos(sw) * 40;
      paint(L, g => curve(g, [[sx, sy], [sx + Math.sin(sw * .5) * 20, sy + 20], [ex, ey]]), { stroke: 1, w: 3, out: 1.5 });
      paint(L, g => { g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + Math.sin(sw) * 8, ey + Math.cos(sw) * 8); }, { stroke: 1, w: 6, o: 1, out: 1.5 });
    }
  }
  // 呆毛（兩個阿哲都有）
  paint(L, g => curve(g, Wb([[24, -58], [30, -84], [46, -82], [40, -70]], 50, 0.8)), { stroke: 1, w: 5, b: 1, out: 0, knock: false });
  out.face = here(30, 0);
}

// ---------------- 光 ----------------
function glow(L, p, r, k, warm = 0) {
  const g = L.b; g.save(); g.globalCompositeOperation = 'destination-out';
  const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(0.5, `rgba(0,0,0,${k * 0.45})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(p.x - r, p.y - r, r * 2, r * 2); g.restore();
}
export function drawBeam(L, a, b, k = 1) {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, nx = -uy, ny = ux, far = 1.45;
  const cone = (wid, d) => paint(L, g => { g.beginPath(); g.moveTo(a.x + nx * 6, a.y + ny * 6); g.lineTo(a.x + dx * far + nx * wid * far, a.y + dy * far + ny * wid * far); g.lineTo(a.x + dx * far - nx * wid * far, a.y + dy * far - ny * wid * far); g.lineTo(a.x - nx * 6, a.y - ny * 6); g.closePath(); }, { o: d * k, knock: false });
  cone(62, 0.16); cone(30, 0.3);
  carve(L, g => { g.beginPath(); for (const f of [-0.55, 0.1, 0.6]) { g.moveTo(a.x + ux * 30, a.y + uy * 30); g.lineTo(a.x + dx * 0.85 + nx * f * 50, a.y + dy * 0.85 + ny * f * 50); } }, 'b', 1.6);
  glow(L, b, 90, 0.3 * k);
  paint(L, g => { g.beginPath(); g.ellipse(b.x, b.y, 40, 48, 0, 0, 7); }, { o: 0.22 * k, knock: false });
}

export function drawMoth(L, x, y, flap, dir = 1) {
  for (const g of [L.b, L.o]) { g.save(); g.translate(x, y); g.scale(dir, 1); }
  const f = 0.25 + 0.75 * Math.abs(flap);
  for (const sy of [-1, 1]) paint(L, g => { g.beginPath(); g.moveTo(-2, 0); g.quadraticCurveTo(-14, sy * 20 * f, 6, sy * 17 * f); g.quadraticCurveTo(8, sy * 6 * f, 2, 0); g.closePath(); }, { out: 2, o: 1 });
  paint(L, g => { g.beginPath(); g.ellipse(0, 0, 9, 3.2, 0, 0, 7); }, { out: 1, b: 1 });
  paint(L, g => { g.beginPath(); g.moveTo(8, -1); g.lineTo(14, -6); g.moveTo(8, 1); g.lineTo(14, 4); }, { stroke: 1, w: 1.6, b: 1, knock: false });
  for (const g of [L.b, L.o]) g.restore();
}

// ---------------- 字卡、字幕 ----------------
export function drawStamp(L, x, y, lines, sc = 1, rot = -0.04) {
  for (const g of [L.b, L.o]) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); }
  const w = 300, h = 112;
  paint(L, g => { g.beginPath(); g.rect(-8, -8, w + 16, h + 16); }, {});
  paint(L, g => { g.beginPath(); g.rect(0, 0, w, h); }, { stroke: 1, w: 5, o: 1, knock: false });
  const g = L.o; g.fillStyle = INK.o; g.textBaseline = 'alphabetic';
  g.font = `700 60px ${FONT}`; g.fillText(lines[0], 18, 68);
  g.font = `700 26px ${FONT}`; g.fillText(lines[1], 20, 100);
  const gb = L.b; gb.fillStyle = INK.b; gb.font = `700 26px ${FONT}`; gb.textAlign = 'right'; gb.fillText(lines[2] || '', w - 18, 100);
  for (const q of [L.b, L.o]) q.restore();
}
// 字幕畫在合成後的畫面上（不受顆粒、鏡頭影響，保持好讀）
export function drawSubtitle(ctx, paper, sub, k = 1) {
  const { speaker, text, who } = sub;
  ctx.save();
  const fsN = 34, fsT = 50; ctx.font = `700 ${fsT}px ${FONT}`; const tw = ctx.measureText(text).width; ctx.font = `700 ${fsN}px ${FONT}`; const nw = ctx.measureText(speaker).width;
  const padX = 26, gap = 22, tagW = nw + 36, totalW = padX + tagW + gap + tw + padX, h = 92, x0 = Math.round(W / 2 - totalW / 2), y0 = H - 72 - h;
  ctx.translate(0, (1 - k) * 10);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, totalW, h); ctx.clip(); ctx.drawImage(paper, 0, 0); ctx.restore();
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = INK.b; ctx.lineWidth = 4; ctx.strokeRect(x0 + 2, y0 + 2, totalW - 4, h - 4);
  const tagC = who === 'night' ? INK.b : INK.o;
  ctx.fillStyle = tagC; ctx.fillRect(x0 + padX, y0 + 20, tagW, h - 40);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = INK.paper; ctx.font = `700 ${fsN}px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText(speaker, x0 + padX + 18, y0 + h / 2 + 1);
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = INK.b; ctx.font = `700 ${fsT}px ${FONT}`; ctx.fillText(text, x0 + padX + tagW + gap, y0 + h / 2 + 2);
  ctx.restore();
}

// ---------------- 鏡頭 ----------------
function cam(depth, t) {
  const z = 1 + depth * 0.085 * smooth(t / 8), cx = 960, cy = 560;
  let sx = 0, sy = 0; const s = t - 3.66; if (s > 0 && s < 0.6) { const a = 6 * Math.exp(-s * 7) * depth; sx = a * Math.sin(s * 70); sy = a * Math.cos(s * 53); }
  return new DOMMatrix().translateSelf(cx + sx, cy + sy).scaleSelf(z, z).translateSelf(-cx, -cy);
}

// ---------------- 表演 ----------------
const DAY_X = 596, NIGHT_X = 1352, S = 1.08, BOULDER = { x: 992, r: 200 };
function dayPose(t) {
  const hid = t > 2.1 && t < 3.4;
  const swing = Math.sin(t * 2 * Math.PI / (t < 3.5 ? 1.4 : 2.4));
  const talk = t >= 4.6 && t < 6.5;
  return {
    mode: 'day', s: S, f: 1,
    x: DAY_X + (hid ? (Math.floor(t * 12) % 2 ? 1.2 : -1.2) : 0),
    crouch: key(t, [[0, .85], [1.74, .85], [1.84, .76, eOut], [2.1, 1.3], [3.38, 1.3], [3.54, 1.38], [3.74, -0.07, eOut], [3.98, 0.03], [4.2, 0]]),
    lean: key(t, [[0, .22], [1.74, .22], [1.84, .14], [2.1, .72], [3.38, .72], [3.54, .8], [3.74, -.12, eOut], [4.0, .07], [4.3, .03]]),
    headTilt: key(t, [[0, 0], [0.9, 0], [1.05, .2], [1.4, .2], [1.55, -.04], [1.8, -.1], [2.1, -.36], [3.54, -.4], [3.74, -.02], [4.0, -.06]]),
    armF: { sh: key(t, [[0, .2], [3.5, .2], [3.74, 1.72, eOut], [3.96, 1.6], [4.3, 1.64]]), el: key(t, [[0, -0.9], [3.5, -0.9], [3.74, .1], [4.3, .14]]), prop: 'flashlight' },
    armB: { sh: key(t, [[0, .75], [0.9, .75], [1.05, .5], [1.42, .5], [1.6, .75], [3.5, .75], [3.74, -.35, eOut], [4.1, .05], [4.4, .12]]), el: key(t, [[0, .5], [0.9, .5], [1.05, 2.35], [1.42, 2.35], [1.6, .5], [3.5, .5], [3.74, .7], [4.4, .3]]), over: t > 0.88 && t < 1.62 ? 2 : 0 },
    eye: {
      open: key(t, [[0, 1], [0.6, 1], [0.66, 0.1, lin], [0.74, 1, lin], [1.78, 1], [1.84, 1.2], [2.05, 1], [3.6, 1], [3.66, 0.85], [3.98, 0.85], [4.06, 1.25, eOut], [4.3, 1.15], [5.95, 1.15], [6.0, 0.1, lin], [6.1, 1.15, lin]]),
      px: key(t, [[0, -.3], [0.35, .7], [0.8, .7], [0.95, .2], [1.45, .2], [1.55, -.8], [1.76, -.8], [1.8, 1, lin], [8, 1]]),
      py: key(t, [[0, 0], [0.9, 0], [1.02, .9], [1.42, .9], [1.52, 0], [4, 0.1]]),
    },
    brow: key(t, [[0, -.3], [1.76, -.3], [1.82, .9], [2.0, .8], [2.2, -.6], [3.55, -.6], [3.66, -1], [3.98, -1], [4.1, 1, eOut], [4.6, 1], [4.9, .55], [8, .6]]),
    mouth: t < 3.6 ? { type: 'flat' } : t < 3.98 ? { type: 'shout', open: key(t, [[3.6, 0], [3.7, .9], [3.98, .7]]) } : t < 4.6 ? { type: 'o', open: .5 } : talk ? { type: 'talk', open: clamp(0.15 + 0.85 * Math.abs(Math.sin(Math.PI * (Math.floor((t - 4.6) * 12) / 12) * 3.3)) * (Math.floor((t - 4.6) * 12) % 5 === 4 ? .3 : 1)) } : { type: 'worry' },
    breath: (t < 3.5 ? 0.9 : 0.6) * (0.5 + 0.5 * swing),
    light: t >= 3.82 && !(t >= 3.875 && t < 3.92),
    sweat: clamp((t - 6.9) / 0.9) * (t < 7.85 ? 1 : 0),
  };
}
function nightPose(t) {
  const x = key(t, [[1.0, 2160], [2.95, 1400, lin], [3.36, NIGHT_X, eOut]]);
  const walk = key(t, [[0, 1], [2.95, 1], [3.38, 0]]), phase = (2160 - x) / 132 * Math.PI * 2;
  const st = t - 3.94;
  return {
    mode: 'night', s: S, f: -1, x, walk, phase,
    lean: key(t, [[0, .3], [3.34, .32], [3.5, .2], [3.94, .2], [4.04, -.08, eOut], [4.3, .02]]),
    bob: key(t, [[0, 0], [3.94, 0], [4.0, -11, eOut], [4.14, 0, eIn]]),
    headTilt: key(t, [[0, .26], [3.94, .26], [4.02, -.14, eOut], [4.3, -.06], [7.4, -.06], [7.7, .08]]),
    armF: { sh: walk > 0.05 ? lerp(1.2, 0.14 * Math.sin(phase), walk) : key(t, [[3.38, 1.2], [3.52, 1.24], [3.94, 1.24], [4.0, 1.34], [4.2, 1.27]]), el: key(t, [[0, .25], [3.3, .25], [3.5, .42], [8, .42]]) },
    armB: { sh: key(t, [[0, .12], [3.94, .12], [4.02, .4, eOut], [4.3, .2]]), el: key(t, [[0, 1.45], [3.94, 1.45], [4.02, 1.7], [4.3, 1.5]]), over: 1, prop: 'phone' },
    eye: {
      open: key(t, [[0, .42], [3.94, .42], [4.0, 1.3, eOut], [4.3, 1.15], [7.05, 1.15], [7.12, 0.08, lin], [7.24, 1.15, lin]]),
      px: key(t, [[0, .3], [3.94, .3], [3.98, 1, lin], [7.4, 1], [7.7, .5]]),
      py: key(t, [[0, .9], [3.94, .9], [3.98, -.1, lin], [7.4, -.1], [7.7, .8]]),
    },
    brow: key(t, [[0, -.1], [3.94, -.1], [4.02, 1, eOut], [8, .9]]),
    mouth: t < 3.96 ? { type: 'flat' } : { type: 'o', open: key(t, [[3.96, 0], [4.1, .55], [4.6, .35]]) },
    hood: key(t, [[0, 1], [3.98, 1], [4.24, -0.06, eIn], [4.36, 0.05], [4.46, 0]]),
    swing: walk > 0.05 ? 0.3 * Math.sin(phase) * walk : (st < 0 ? 0.1 * Math.exp(-(t - 3.38) * 3) * Math.sin((t - 3.38) * 9) : 0.55 * Math.exp(-st * 1.3) * Math.sin(st * 9)),
    breath: 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 3),
  };
}
const groundFor = p => lx => (groundY(p.x + lx * p.f * p.s) - groundY(p.x)) / p.s;

// ---------------- 合成 ----------------
let A = null;
function layerPair(mask) { const mk = () => { const c = new OffscreenCanvas(W, H); return c.getContext('2d'); }; return mask ? { b: mk(), o: mk(), m: mk() } : { b: mk(), o: mk() }; }
function group(fn, mask) { const L = layerPair(mask); fn(L); return L; }
function init() {
  A = { paper: makePaper(), grain: makeGrain(), border: makeBorder(), L: layerPair(false), T: layerPair(true) };
  A.sky = group(drawSky, false); A.ranges = group(drawRanges, true); A.summit = group(drawSummit, true);
}
function isolate(L, fn, halo = 7) {
  const T = A.T;
  for (const g of [T.b, T.o, T.m]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.setTransform(L.b.getTransform()); }
  const r = fn(T);
  for (const k of ['b', 'o']) {
    const g = L[k]; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.drawImage(T.m.canvas, Math.cos(a) * halo, Math.sin(a) * halo); }
    g.drawImage(T.m.canvas, 0, 0); g.globalCompositeOperation = 'source-over'; g.drawImage(T[k].canvas, 0, 0); g.restore();
  }
  return r;
}
function stampGroup(L, G, m) {
  for (const k of ['b', 'o']) { const g = L[k]; g.save(); g.setTransform(m); if (G.m) { g.globalCompositeOperation = 'destination-out'; g.drawImage(G.m.canvas, 0, 0); } g.globalCompositeOperation = 'source-over'; g.drawImage(G[k].canvas, 0, 0); g.restore(); }
}
const contact = (L, x, rx, ry) => paint(L, g => { g.beginPath(); g.ellipse(x, groundY(x) + ry * 0.4, rx, ry, 0, 0, 7); }, { b: 1, knock: false });
const setT = (L, m) => { L.b.setTransform(m); L.o.setTransform(m); };

export async function draw(ctx, t) {
  if (!A) init();
  const L = A.L, tb = Math.floor(t * 12) / 12, boil = Math.floor(t * 12);
  for (const g of [L.b, L.o]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); }
  const c0 = cam(0, t), c1 = cam(0.25, t), c2 = cam(0.6, t), c3 = cam(1, t);
  stampGroup(L, A.sky, c0); setT(L, c0); drawStars(L, t); drawClouds(L, t);
  stampGroup(L, A.ranges, c1); setT(L, c1); drawTownLights(L, t);
  stampGroup(L, A.summit, c2); setT(L, c2);
  // 中景
  isolate(L, T => drawBoulder(T, { x: BOULDER.x, y: groundY(BOULDER.x) + 4, r: BOULDER.r, labels: ['11 點睡', '7 點起'], boil, seed: 7 }), 6);
  contact(L, BOULDER.x, BOULDER.r * 0.9, 13);
  const dp = dayPose(tb); dp.y = groundY(dp.x); dp.ground = groundFor(dp); dp.boil = boil; dp.cam = c2;
  const np = nightPose(tb); np.y = groundY(np.x); np.ground = groundFor(np); np.boil = boil; np.cam = c2;
  const dOut = isolate(L, T => drawZhe(T, dp));
  const nOut = isolate(L, T => drawZhe(T, np));
  contact(L, np.x - 4, 46 * (1 - np.walk * 0.4), 7);
  isolate(L, T => drawRock(T, { x: 588, y: groundY(588) + 2, w: 300, h: 245, seed: 12, boil, d: 0.72 }), 6);
  contact(L, 588, 160, 12);
  // 光：手機（冷光，只去掉藍墨）、手電筒（暖光）
  if (nOut.phone) glow(L, nOut.phone, 120, 0.4 + (t > 6.4 && t < 6.6 ? 0.25 : 0) + 0.04 * Math.sin(t * 31));
  if (dp.light && dOut.tip && nOut.face) drawBeam(L, dOut.tip, nOut.face, t < 3.86 ? 0.7 : 1);
  // 被光吸引的飛蛾
  if (t > 4.15 && dOut.tip && nOut.face) {
    const u = t - 4.15, k = smooth(u / 0.8);
    const mx = lerp(dOut.tip.x, nOut.face.x, 0.5) + lerp(260, 0, k) + 46 * Math.sin(u * 2.3) + 16 * Math.sin(u * 5.3);
    const my = lerp(dOut.tip.y, nOut.face.y, 0.5) - lerp(260, 28, k) + 22 * Math.sin(u * 3.1 + 1) + 6 * Math.sin(u * 11);
    drawMoth(L, mx, my, Math.sin(t * 2 * Math.PI * 7), Math.cos(u * 2.3) > 0 ? 1 : -1);
  }
  // 前景
  setT(L, c3);
  isolate(L, T => drawForeground(T, t), 5);
  // 字卡
  L.b.setTransform(1, 0, 0, 1, 0, 0); L.o.setTransform(1, 0, 0, 1, 0, 0);
  if (t >= 0.3) drawStamp(L, 80, 66, ['凌晨 3:00', '山頂', '第 247 次'], key(tb, [[0.3, 1.3], [0.46, 1, eOut]]));
  // 顆粒、版框
  const gr = A.grain;
  for (const [k, ox, oy] of [['b', boil * 37 % 512, boil * 91 % 512], ['o', boil * 53 % 512 + 200, boil * 29 % 512 + 100]]) {
    const g = L[k]; g.save(); g.globalCompositeOperation = 'destination-out'; const p = g.createPattern(gr.canvas ?? gr, 'repeat'); p.setTransform(new DOMMatrix().translateSelf(ox, oy)); g.fillStyle = p; g.fillRect(0, 0, W, H); g.drawImage(A.border, 0, 0); g.restore();
  }
  // 印刷：紙 → 橘版 → 藍版（multiply），套印偏差＋輕微晃動
  ctx.drawImage(A.paper, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  const jr = rng(boil * 3 + 1);
  ctx.drawImage(L.o.canvas, 5 + (jr() - .5) * 1.4, -3 + (jr() - .5) * 1.4);
  ctx.drawImage(L.b.canvas, (jr() - .5) * 0.8, (jr() - .5) * 0.8);
  ctx.globalCompositeOperation = 'source-over';
  if (t >= 4.6) drawSubtitle(ctx, A.paper, { speaker: '白天的阿哲', who: 'day', text: '「你為什麼每天晚上都把它推回來？」' }, key(tb, [[4.6, 0], [4.75, 1, eOut]]));
}
function drawForeground(L, t) {
  const tb = Math.floor(t * 12) / 12;
  const rockL = wob([[-40, 1100], [-40, 985], [70, 958], [190, 962], [270, 990], [320, 1100]], 3 + Math.floor(t * 12) % 3, 1);
  paint(L, g => blob(g, rockL), { b: 1, o: 0.4 });
  carve(L, g => { g.beginPath(); const r = rng(8); for (let i = 0; i < 12; i++) { const x = 20 + r() * 240, y = 985 + r() * 60; gouge(g, x, y, x + 26 + r() * 24, y - 4 + r() * 4, 1.4 + r()); } }, 'b');
  // 乾掉的花梗
  for (const [x, h, ph] of [[150, 250, 0], [212, 200, 1.3], [1700, 230, 2.1]]) {
    const a = 0.05 * Math.sin(tb * 1.6 + ph), tx = x + Math.sin(a) * h, ty = 1090 - Math.cos(a) * h;
    paint(L, g => curve(g, [[x, 1090], [x + Math.sin(a * .5) * h * .5, 1090 - h * .5], [tx, ty]]), { stroke: 1, w: 4, b: 1, o: 0.4 });
    paint(L, g => { g.beginPath(); for (let k = 0; k < 7; k++) { const aa = k / 7 * 6.283 + a; g.moveTo(tx, ty); g.lineTo(tx + Math.cos(aa) * 16, ty + Math.sin(aa) * 16 - 6); } }, { stroke: 1, w: 3, b: 1, o: 0.4 });
  }
  const r = rng(61);
  for (const [x0, x1, n, hmin, hmax] of [[-20, 520, 34, 60, 190], [1560, 1940, 30, 60, 210]]) {
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), h = hmin + r() * (hmax - hmin), base = 1090, ph = r() * 6, l0 = (r() - .5) * 0.5;
      const a = l0 + 0.07 * Math.sin(tb * 1.9 + ph + x * 0.004) + 0.03 * Math.sin(tb * 4.3 + ph);
      const tx = x + Math.sin(a) * h, ty = base - Math.cos(a) * h, mx = x + Math.sin(a * .5) * h * .5, my = base - h * .5;
      paint(L, g => { g.beginPath(); g.moveTo(x - 6, base); g.quadraticCurveTo(mx - 3, my, tx, ty); g.quadraticCurveTo(mx + 3, my, x + 6, base); g.closePath(); }, { b: 1, o: 0.4 });
    }
  }
}
