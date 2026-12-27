// 麻膠版畫（linocut）四色套印模板 —— 阿哲與作息之石
// 四塊版 K 靛黑 / R 朱紅 / T 青綠 / Y 金黃，各畫在自己的離屏 canvas，最後以 multiply 疊在紙上。
// 「光」= 把版上的墨刻掉（destination-out）。顏色有語意：R 只屬白天的阿哲，T 屬夜晚，Y 是光。
// 模板函式：buildBG / drawRock / drawZhe / drawBush / drawGrass / drawBeam / drawSubtitle，都吃參數。
export const duration = 8;

const W = 1920, H = 1080;
export const INK = { K: '#1b1f32', R: '#d44f2a', T: '#2b8790', Y: '#f1c24c' };
const PLATES = ['Y', 'T', 'R', 'K'];
const REG = { K: [0, 0], R: [3, -2], T: [-2, 2], Y: [2, 3] }; // 套版錯位
const FONT_SANS = '"Noto Sans CJK TC"', FONT_SERIF = '"Noto Serif CJK TC"';

// ---------- 小工具 ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const prog = (t, a, b) => clamp((t - a) / (b - a));
const smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const easeOut = u => { u = clamp(u); return 1 - (1 - u) ** 3; };
const easeIn = u => { u = clamp(u); return u ** 3; };
const easeInOut = u => { u = clamp(u); return u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; };
const backOut = (u, k = 1.8) => { u = clamp(u); const c = k + 1; return 1 + c * (u - 1) ** 3 + k * (u - 1) ** 2; };
const spring = (t, t0, amp, freq = 9, decay = 5) => t < t0 ? 0 : amp * Math.exp(-decay * (t - t0)) * Math.sin(freq * (t - t0));
function hash(n) { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, seed = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + seed * 101.7), hash(i + 1 + seed * 101.7), u); }
function rng(seed) { let a = (Math.floor(seed * 9973) * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rot = ([x, y], a, [ox, oy] = [0, 0]) => { const c = Math.cos(a), s = Math.sin(a), dx = x - ox, dy = y - oy; return [ox + dx * c - dy * s, oy + dx * s + dy * c]; };
const lerp2 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---------- 幾何 ----------
function ell(cx, cy, rx, ry, n = 72, a0 = 0, a1 = Math.PI * 2) { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; }
// Catmull-Rom
function spline(pts, closed = true, n = 8) {
  const out = [], m = pts.length, N = closed ? m : m - 1;
  for (let i = 0; i < N; i++) {
    const p0 = pts[closed ? (i - 1 + m) % m : Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[(i + 1) % m], p3 = pts[closed ? (i + 2) % m : Math.min(i + 2, m - 1)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
    }
  }
  if (!closed) out.push(pts[m - 1]);
  return out;
}
function resample(pts, step, closed) {
  const out = [], m = pts.length, N = closed ? m : m - 1;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(l / step));
    for (let j = 0; j < k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]);
  }
  if (!closed) out.push(pts[m - 1]);
  return out;
}
// 刀刻的抖邊：沿法線位移
function wob(pts, amp, seed, closed = true, step = 6) {
  const q = resample(pts, step, closed), m = q.length, out = []; let s = 0;
  for (let i = 0; i < m; i++) {
    const a = q[(i - 1 + m) % m], b = q[(i + 1) % m]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1;
    const d = (vnoise(s / 40, seed) - .5) * 2 * amp + (vnoise(s / 9, seed + 7) - .5) * amp * .6;
    out.push([q[i][0] - dy / l * d, q[i][1] + dx / l * d]);
    if (i < m - 1) s += Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]);
  }
  return out;
}
function trace(c, pts, closed = true) { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); if (closed) c.closePath(); }
// 一條收尖的長刻線（加進目前的 path）
function taper(c, pts, w) {
  const m = pts.length, Lp = [], Rp = [];
  for (let i = 0; i < m; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const ww = w / 2 * Math.sin(Math.PI * i / (m - 1)) ** .6;
    Lp.push([pts[i][0] - dy / l * ww, pts[i][1] + dx / l * ww]); Rp.push([pts[i][0] + dy / l * ww, pts[i][1] - dx / l * ww]);
  }
  trace(c, Lp.concat(Rp.reverse()));
}
function gouge(c, x1, y1, x2, y2, w) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; c.moveTo(x1, y1); c.quadraticCurveTo(mx + nx, my + ny, x2, y2); c.quadraticCurveTo(mx - nx, my - ny, x1, y1); }

// ---------- 版的操作 ----------
const each = (P, f) => { for (const k of PLATES) f(P[k], k); };
function knock(P, pts, halo = 0, only) {
  each(P, (c, k) => {
    if (only && !only.includes(k)) return;
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); trace(c, pts); c.fill();
    if (halo) { c.lineWidth = halo; c.lineJoin = 'round'; c.stroke(); } c.restore();
  });
}
function fill(c, pts) { c.beginPath(); trace(c, pts); c.fill(); }
function carve(c, f) { c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); f(c); c.fill(); c.restore(); }
function clipTo(c, pts, f) { c.save(); c.beginPath(); trace(c, pts); c.clip(); f(c); c.restore(); }
// 變寬刀線：法線朝 sd（背光方向）的地方粗，受光處細
function inkLine(c, pts, closed, w, sd = [-.6, .8], minf = .35, taper = false) {
  const m = pts.length; if (m < 2) return;
  let area = 0; if (closed) for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % m]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area >= 0 ? 1 : -1, L = [], R = [];
  for (let i = 0; i < m; i++) {
    const a = pts[closed ? (i - 1 + m) % m : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % m : Math.min(m - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const nx = dy * sg, ny = -dx * sg; // 外法線
    let ww = w * (minf + (1 - minf) * clamp(.5 + .7 * (nx * sd[0] + ny * sd[1])));
    if (taper) ww *= Math.sin(Math.PI * clamp(i / (m - 1), .04, .96)) ** .6;
    L.push([pts[i][0] + nx * ww / 2, pts[i][1] + ny * ww / 2]); R.push([pts[i][0] - nx * ww / 2, pts[i][1] - ny * ww / 2]);
  }
  c.beginPath();
  if (closed) { trace(c, L); trace(c, R.slice().reverse()); c.fill('evenodd'); }
  else { trace(c, L.concat(R.reverse())); c.fill(); }
}
// 從邊緣往內收尖的刻線陰影：沿 p0→p1 每隔 gap 一刀，方向 dir（朝內）
function sideHatch(c, p0, p1, dir, depth, gap, w, seed, carveIt = false) {
  const r = rng(seed), l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(1, Math.floor(l / gap));
  c.save(); if (carveIt) c.globalCompositeOperation = 'destination-out'; c.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = lerp(p0[0], p1[0], u), y = lerp(p0[1], p1[1], u), d = depth * (.55 + .45 * r());
    gouge(c, x - dir[0] * d, y - dir[1] * d, x + dir[0] * d, y + dir[1] * d, w * (.7 + .5 * r()));
  }
  c.fill(); c.restore();
}

// ---------- 紙、油墨斑駁、版框（一次算好） ----------
let PAPER, SPECK, FRAME, BG, PL; const BGS = 1.2;
function buildPaper() {
  const c = mk(W + 80, H + 80), x = c.getContext('2d'), id = x.createImageData(c.width, c.height), d = id.data;
  for (let i = 0, p = 0; i < c.width * c.height; i++, p += 4) {
    const px = i % c.width, py = (i / c.width) | 0;
    const n = (hash(i * .7311) - .5) * 9 + (vnoise(px / 37 + py * .013, 3) - .5) * 10 + (vnoise(py / 3.1 + px * .002, 9) - .5) * 4;
    d[p] = 239 + n; d[p + 1] = 229 + n; d[p + 2] = 205 + n * .9; d[p + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  const r = rng(11); x.lineCap = 'round';
  for (let i = 0; i < 900; i++) { // 紙纖維
    const px = r() * c.width, py = r() * c.height, a = r() * Math.PI, l = 8 + r() * 30;
    x.strokeStyle = r() < .5 ? 'rgba(120,100,70,.10)' : 'rgba(255,250,235,.25)'; x.lineWidth = .6 + r();
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * .5 + (r() - .5) * 8, py + Math.sin(a) * l * .5 + (r() - .5) * 8, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  return c;
}
function buildSpeck() {
  const c = mk(W + 160, H + 160), x = c.getContext('2d'), id = x.createImageData(c.width, c.height), d = id.data;
  for (let i = 0, p = 0; i < c.width * c.height; i++, p += 4) {
    const px = i % c.width, py = (i / c.width) | 0;
    const streak = vnoise(px / 260 + vnoise(py / 7, 4) * .4, 5) * vnoise(py / 2.3, 6);
    let a = Math.max(0, streak - .55) * 260;           // 滾筒沒滾勻的橫紋
    if (hash(i * 1.37 + 5) > .9945) a = 255;              // 針孔
    d[p + 3] = a;
  }
  x.putImageData(id, 0, 0);
  const r = rng(21); x.fillStyle = '#000';
  for (let i = 0; i < 1100; i++) { x.beginPath(); x.ellipse(r() * c.width, r() * c.height, .6 + r() * 2.2, .5 + r() * 1.4, r() * 3, 0, 7); x.fill(); }
  return c;
}
function buildFrame() { // 版框外的紙邊
  const c = mk(W, H), x = c.getContext('2d'), m = 30;
  const pts = wob([[m, m], [W - m, m], [W - m, H - m], [m, H - m]], 2.2, 77, true, 10);
  x.fillStyle = '#000'; x.beginPath(); x.rect(0, 0, W, H); trace(x, pts); x.fill('evenodd');
  return c;
}

// ---------- 場景配置 ----------
export const groundY = x => 785 + 0.00022 * (x - 960) ** 2;
const MOON = { x: 960, y: 330, r: 238 };
const ROCK = { x: 960, base: 787, rx: 212, ry: 198 };

function ridge(x, seed, base, amp, f) { return base - amp * (vnoise(x / f, seed) * .7 + vnoise(x / (f * .37), seed + 2) * .3); }

// 背景：天空、月亮時鐘、遠山、山谷城市、近山丘、滾石的軌跡
export function buildBG(P) {
  const { K, T, Y } = P;
  // 天空：T 底 + K 蓋滿，再刻出月暈同心圓
  T.fillRect(0, 0, W, H); K.fillRect(0, 0, W, H);
  const r = rng(3);
  carve(K, c => {
    for (let rr = MOON.r + 16; rr < 1150; rr += 19 + (rr - MOON.r) * .02) {
      const w = Math.max(0, 11 * (1 - (rr - MOON.r) / 560)) + 1.1;
      let a = r() * 6.28; const end = a + 6.28;
      while (a < end) {
        const seg = .15 + r() * .5, gap = .02 + r() * .06 * (1 + (rr - MOON.r) / 300);
        const a1 = Math.min(a + seg, end), n = Math.ceil((a1 - a) * rr / 14), wob1 = (r() - .5) * 4;
        const pts = []; for (let i = 0; i <= n; i++) { const aa = lerp(a, a1, i / n), rad = rr + wob1 + Math.sin(aa * 5 + rr) * 1.5; pts.push([MOON.x + Math.cos(aa) * rad, MOON.y + Math.sin(aa) * rad * .96]); }
        taper(c, pts, w);
        a = a1 + gap;
      }
    }
  });
  // 月亮 = 紙白 + 金黃，刻出坑洞；鐘面刻度與指針（三點）
  const moon = wob(ell(MOON.x, MOON.y, MOON.r, MOON.r, 120), 2, 31);
  knock(P, moon, 0); fill(Y, moon);
  carve(Y, c => { const rr = rng(8); for (let i = 0; i < 26; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * MOON.r * .8, s = 3 + rr() * 8; c.moveTo(MOON.x + Math.cos(a) * d + s, MOON.y + Math.sin(a) * d); c.ellipse(MOON.x + Math.cos(a) * d, MOON.y + Math.sin(a) * d, s, s * .8, rr() * 3, 0, 7); } });
  carve(Y, c => { for (let i = 0; i < 14; i++) { const y = MOON.y - MOON.r + 60 + i * 26; gouge(c, MOON.x - MOON.r + 40 + (i % 3) * 9, y, MOON.x - MOON.r * .1, y + 4, 2.2); } });
  K.save(); K.beginPath(); trace(K, moon); K.clip(); K.beginPath();
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 - 1.5708, r0 = MOON.r - (i % 3 ? 30 : 46), r1 = MOON.r - 12; gouge(K, MOON.x + Math.cos(a) * r0, MOON.y + Math.sin(a) * r0, MOON.x + Math.cos(a) * r1, MOON.y + Math.sin(a) * r1, i % 3 ? 7 : 13); }
  K.fill(); K.restore();
  // 遠山：只有 T，刻紙白稜線
  const far = []; for (let x = -40; x <= W + 40; x += 12) far.push([x, ridge(x, 5, 760, 150, 260)]); far.push([W + 40, H], [-40, H]);
  knock(P, far); fill(T, far);
  carve(T, c => { const rr = rng(9); for (let i = 0; i < 260; i++) { const x = rr() * W, y0 = ridge(x, 5, 760, 150, 260), d = rr() * 70, dy = ridge(x + 4, 5, 760, 150, 260) - y0; gouge(c, x, y0 + d + 4, x + 22 + rr() * 30, y0 + d + 4 + dy * 6 + rr() * 6, 1.6 + rr() * 1.4 * (1 - d / 70)); } });
  // 中景山：T + K，K 刻斜線露出 T
  const mid = []; for (let x = -40; x <= W + 40; x += 10) mid.push([x, ridge(x, 12, 845, 120, 180)]); mid.push([W + 40, H], [-40, H]);
  knock(P, mid); fill(T, mid);
  clipTo(K, mid, c => { c.beginPath(); const rr = rng(13); for (let x = -30; x < W + 30; x += 6) { const y0 = ridge(x, 12, 845, 120, 180); const l = 30 + rr() * 60; gouge(c, x + 6, y0 + 10 + rr() * 8, x - 20 - rr() * 10, y0 + 10 + l, 2.6 + rr() * 1.6); } c.fill(); });
  inkLine(K, mid.slice(0, -2), false, 3.2);
  // 近山丘（山頂）：T + K，刻草紋露 T，稜線刻紙白
  const hill = []; for (let x = -40; x <= W + 40; x += 8) hill.push([x, groundY(x)]); hill.push([W + 40, H + 40], [-40, H + 40]);
  const hillW = wob(hill, 2.5, 41, true, 8);
  knock(P, hillW); fill(T, hillW); fill(K, hillW);
  carve(K, c => {
    const rr = rng(19);
    for (let i = 0; i < 2300; i++) {
      const x = rr() * W, g = groundY(x), dd = (rr() ** 1.6) * (H - g + 40), y = g + 10 + dd, dens = 1 - dd / 320;
      if (rr() > dens + .15) continue;
      const slope = 0.00044 * (x - 960), a = Math.atan(slope) - 1.5708 + (rr() - .5) * .6, l = 8 + rr() * 16;
      gouge(c, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 1.4 + 2.2 * clamp(dens) * rr());
    }
  });
  carve(K, c => { const pts = []; for (let x = -20; x <= W + 20; x += 6) pts.push([x, groundY(x) + 7 + Math.sin(x / 23) * 1.2]); for (let i = 0; i < pts.length - 1; i++) { if (hash(i * 3.1) < .06) continue; gouge(c, pts[i][0], pts[i][1] - 2, pts[i + 1][0], pts[i + 1][1] - 2, 4.2); } });
  // 每晚滾下去的軌跡（右坡）：斷續的壓痕、被壓倒的草、碎石
  carve(K, c => {
    const rr = rng(23), f = u => [lerp(1150, 1930, u), groundY(1150) + 34 + u * 230 + Math.sin(u * 5) * 14];
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 70; i++) {
      if (rr() < .3) continue;
      const u = i / 70, a = f(u), e = f(u + .009 + rr() * .006), off = s * (16 + u * 34);
      gouge(c, a[0], a[1] + off, e[0], e[1] + off + (rr() - .5) * 3, 1.6 + u * 2.4);
    }
    for (let i = 0; i < 60; i++) { const u = rr(), p = f(u), off = (rr() - .5) * (30 + u * 60); const a = -.4 + (rr() - .5) * .5, l = 6 + rr() * 10; gouge(c, p[0], p[1] + off, p[0] + Math.cos(a) * l, p[1] + off + Math.sin(a) * l, 1.4); }
    for (let i = 0; i < 26; i++) { const u = rr(), p = f(u), off = (rr() - .5) * (40 + u * 80); c.moveTo(p[0] + 4, p[1] + off); c.ellipse(p[0], p[1] + off, 2 + rr() * 3, 1.5 + rr() * 2, 0, 0, 7); }
  });
}

// ---------- 星星與雲（動態，畫在背景上） ----------
const STARS = (() => { const r = rng(29), s = []; while (s.length < 46) { const x = 60 + r() * (W - 120), y = 50 + r() * 560; if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 110) continue; if (y > ridge(x, 5, 760, 150, 260) - 40) continue; s.push([x, y, 3 + r() * 9, r() * 6.28]); } return s; })();
// 月亮鐘的指針：clock = 小時（例如 2.983 = 2:59），可帶彈跳
export function drawClock(P, hour, kick = 0) {
  const K = P.K, hA = (hour % 12) / 12 * 6.283 - 1.5708, mA = (hour % 1) * 6.283 - 1.5708 + kick;
  K.beginPath();
  gouge(K, MOON.x - Math.cos(hA) * 18, MOON.y - Math.sin(hA) * 18, MOON.x + Math.cos(hA) * 128, MOON.y + Math.sin(hA) * 128, 20);
  gouge(K, MOON.x - Math.cos(mA) * 20, MOON.y - Math.sin(mA) * 20, MOON.x + Math.cos(mA) * 188, MOON.y + Math.sin(mA) * 188, 13);
  K.fill(); K.beginPath(); K.arc(MOON.x, MOON.y, 13, 0, 7); K.fill();
  carve(K, c => c.arc(MOON.x, MOON.y, 4, 0, 7));
}
export function drawSky(P, t) {
  // 流星（0.25–0.75 秒）
  if (t > .25 && t < .75) {
    const u = (t - .25) / .5, hx = lerp(1780, 1380, u), hy = lerp(70, 250, u), tl = 160 * Math.sin(Math.PI * u);
    for (const k of ['K', 'T']) carve(P[k], c => gouge(c, hx, hy, hx + tl * .91, hy - tl * .41, 3.4));
  }
  for (const [x, y, s, ph] of STARS) {
    const k = s * (.55 + .45 * Math.sin(t * 2.4 + ph * 3)) + 1.5;
    each(P, (c, n) => { if (n !== 'K' && n !== 'T') return; carve(c, cc => { gouge(cc, x - k, y, x + k, y, k * .28); gouge(cc, x, y - k * 1.3, x, y + k * 1.3, k * .28); }); });
  }
}

// ---------- 石頭 ----------
// o = {x, base, rot, seed, pool:{x,y,r,a}}；字在石頭上：「11 點睡」「7 點起」，前面一個沒打勾的朱紅方框
export function drawRock(P, o) {
  const { K, T, R, Y } = P, seed = o.seed || 1;
  each(P, c => { c.save(); c.translate(o.x, o.base); c.rotate(o.rot || 0); });
  const cy = -ROCK.ry + 6, base = [];
  for (let i = 0; i < 90; i++) {
    const a = i / 90 * 6.283; let rx = ROCK.rx, ry = ROCK.ry;
    const lump = 1 + .05 * Math.sin(a * 3 + 1) + .035 * Math.sin(a * 5 + 2);
    let y = cy + Math.sin(a) * ry * lump; if (y > -4) y = -4 + (y + 4) * .25; // 底部壓平
    base.push([Math.cos(a) * rx * lump, y]);
  }
  const shape = wob(base, 2.2, seed + (o.boil || 0) * 0.37);
  knock(P, shape, 8); fill(T, shape); fill(K, shape);
  // 順著球面的刻痕，越靠上緣（月光）越寬
  clipTo(K, shape, c => {
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); const r = rng(seed + 5);
    for (let j = 0; j < 15; j++) {
      const v = j / 14, yy = cy - ROCK.ry * .95 + v * ROCK.ry * 1.75, half = ROCK.rx * Math.sqrt(Math.max(0, 1 - ((yy - cy) / ROCK.ry) ** 2)) * 1.02;
      const lit = clamp(1 - v * 1.25), segs = 5 + (r() * 3 | 0);
      for (let k = 0; k < segs; k++) {
        if (r() < .25 + v * .35) continue;
        const u0 = -1 + 2 * k / segs + r() * .05, u1 = u0 + 2 / segs * (.55 + r() * .35);
        const p0 = [u0 * half, yy + (1 - u0 * u0) * 14], p1 = [u1 * half, yy + (1 - u1 * u1) * 14];
        gouge(c, p0[0], p0[1], p1[0], p1[1], 1.5 + 6 * lit * (.5 + r()));
      }
    }
    c.fill();
    // 月光從後方：上緣一圈刻白
    c.beginPath(); const rim = shape.filter(p => p[1] < cy - 20);
    for (let i = 0; i < rim.length - 1; i++) { const p = rim[i], q = rim[i + 1], k = 1 - (p[1] - (cy - ROCK.ry)) / (ROCK.ry * .9); gouge(c, p[0] * .96, p[1] + 6, q[0] * .96, q[1] + 6, 1 + 5 * clamp(k)); }
    c.fill();
  });
  // 手電筒的光落在石頭上
  if (o.pool && o.pool.a > 0) {
    const { x, y, r, a } = o.pool, lx = x - o.x, ly = y - o.base;
    clipTo(K, shape, c => { c.globalCompositeOperation = 'destination-out'; c.beginPath(); const rr = rng(seed + 9); for (let i = -6; i <= 6; i++) { const yy = ly + i * r * a / 7, hw = Math.sqrt(Math.max(0, 1 - (i / 6.5) ** 2)) * r * a; gouge(c, lx - hw, yy, lx + hw, yy + 3, 4.5 + 2 * rr()); } c.fill(); });
    clipTo(Y, shape, c => { c.beginPath(); c.ellipse(lx, ly, r * a, r * a * .82, 0, 0, 7); c.fill(); });
    clipTo(T, shape, c => { c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.ellipse(lx, ly, r * a * .8, r * a * .66, 0, 0, 7); c.fill(); });
  }
  // 計數刻痕（失敗的天數）
  carve(K, c => {
    const r = rng(seed + 3);
    for (let g = 0; g < 3; g++) {
      const ox = 70 + g * 38, oy = -96 + g * 6;
      for (let i = 0; i < 4; i++) gouge(c, ox + i * 7, oy, ox + i * 7 + 1, oy + 30, 2.2);
      if (g < 2) gouge(c, ox - 5, oy + 22, ox + 28, oy + 6, 2.2);
    }
    void r;
  });
  // 字：刻成紙白（所有版都挖掉）
  const lines = [['11 點睡', -2, -258], ['7 點起', -2, -168]];
  for (const [txt, lx0, ly0] of lines) {
    each(P, c => {
      c.save(); c.globalCompositeOperation = 'destination-out'; c.font = `bold 66px ${FONT_SANS}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      let x = lx0 - c.measureText(txt).width / 2 + 26; const r = rng(ly0 + 1);
      for (const ch of txt) {
        const w = c.measureText(ch).width, j = (r() - .5) * 3, a = (r() - .5) * .07;
        c.save(); c.translate(x + w / 2, ly0 + j); c.rotate(a);
        for (const [dx, dy] of [[0, 0], [1.2, .6], [-.8, .9]]) c.fillText(ch, -w / 2 + dx, dy);
        c.restore(); x += w;
      }
      c.restore();
    });
    // 朱紅待辦方框（還沒打勾）
    const bx = lx0 - 150, by = ly0 - 22;
    knock(P, [[bx - 3, by - 3], [bx + 43, by - 3], [bx + 43, by + 43], [bx - 3, by + 43]], 0, ['K', 'T']);
    R.beginPath(); trace(R, wob([[bx, by], [bx + 40, by], [bx + 40, by + 40], [bx, by + 40]], 1.5, ly0)); R.lineWidth = 7; R.lineJoin = 'round'; R.stroke();
  }
  // 外輪廓刀線
  inkLine(K, shape, true, 9, [-.2, 1], .3);
  each(P, c => c.restore());
  return shape;
}

// ---------- 角色：阿哲 ----------
// 共用：同一顆頭、圓眼鏡、翹起的呆毛、右臉頰一顆痣。
// day：朱紅毛衣、米色長褲、球鞋、拿手電筒、眼睛睜大、髮型整齊、臉頰朱紅腮紅
// night：青綠帽T（帽子可戴可掉）、短褲、藍白拖、拿手機、半睜眼、黑眼圈、亂髮
// o = { mode, x, y, face(1 右 / -1 左), s, jump, crouch, lean, tilt, feet:[[x,y],[x,y]], armF:[x,y], armB:[x,y],
//       eye:'open'|'sleepy'|'shock'|'squint'|'closed'|'wide', pupil:[x,y], brow, mouth:'flat'|'o'|'open'|'yawn'|'talk1'|'talk2',
//       hood(0..1), cowlick(彈跳角度), item:'flashlight'|'phone', itemAim:[x,y]（本地座標的指向點）, lit(臉被金光照), sweat, breath, boil }
const L1 = 98, L2 = 98, A1 = 74, A2 = 68;
function ik(a, b, l1, l2, low = true) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); const dd = clamp(d, 1, l1 + l2 - .5);
  const base = Math.atan2(dy, dx), k = Math.acos(clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1));
  const j1 = [a[0] + Math.cos(base - k) * l1, a[1] + Math.sin(base - k) * l1], j2 = [a[0] + Math.cos(base + k) * l1, a[1] + Math.sin(base + k) * l1];
  const j = low === 'fwd' ? (j1[0] > j2[0] ? j1 : j2) : (j1[1] > j2[1] ? j1 : j2);
  const e = [a[0] + dx / (d || 1) * Math.min(d, l1 + l2 - .5), a[1] + dy / (d || 1) * Math.min(d, l1 + l2 - .5)];
  return [j, e];
}
function limb(a, b, c, wa, wb, wc) {
  const n = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  const na = n(a, b), nc = n(b, c), nb0 = [(na[0] + nc[0]) / 2, (na[1] + nc[1]) / 2], lb = Math.hypot(...nb0) || 1, nb = [nb0[0] / lb, nb0[1] / lb];
  const da = [b[0] - a[0], b[1] - a[1]], la = Math.hypot(...da) || 1, ua = [da[0] / la, da[1] / la];
  const dc = [c[0] - b[0], c[1] - b[1]], lc = Math.hypot(...dc) || 1, uc = [dc[0] / lc, dc[1] / lc];
  const pts = [
    [a[0] + na[0] * wa / 2, a[1] + na[1] * wa / 2], [b[0] + nb[0] * wb / 2, b[1] + nb[1] * wb / 2], [c[0] + nc[0] * wc / 2, c[1] + nc[1] * wc / 2],
    [c[0] + uc[0] * wc * .45, c[1] + uc[1] * wc * .45],
    [c[0] - nc[0] * wc / 2, c[1] - nc[1] * wc / 2], [b[0] - nb[0] * wb / 2, b[1] - nb[1] * wb / 2], [a[0] - na[0] * wa / 2, a[1] - na[1] * wa / 2],
    [a[0] - ua[0] * wa * .4, a[1] - ua[1] * wa * .4]];
  return spline(pts, true, 5);
}
export function poseZhe(o) {
  const cr = o.crouch || 0, br = o.breath || 0;
  const hip = [-cr * 22, -188 + cr * 96 + br * 1.5];
  const lean = (o.lean || 0) + cr * .42;
  const TP = p => add(hip, rot(p, lean));
  const sh = { B: TP([-30, -128 - br * 2]), F: TP([32, -126 - br * 2]) };
  const neck = TP([6, -146]);
  const head = add(TP([10, -205 - br * 1.2]), [o.headX || 0, o.headY || 0]);
  const headRot = lean * .45 + (o.tilt || 0);
  const feet = o.feet || [[-28, 0], [30, 0]];
  const legB = ik([hip[0] - 15, hip[1]], feet[0], L1, L2, 'fwd'), legF = ik([hip[0] + 15, hip[1]], feet[1], L1, L2, 'fwd');
  const armB = ik(sh.B, o.armB || TP([-34, -30]), A1, A2), armF = ik(sh.F, o.armF || TP([40, -28]), A1, A2);
  return { hip, lean, TP, sh, neck, head, headRot, feet, legB, legF, armB, armF };
}
function headPts(H, hr) {
  const raw = [[-56, -4], [-46, -48], [-4, -66], [38, -54], [56, -24], [59, 6], [50, 40], [28, 60], [-12, 58], [-44, 34]];
  return spline(raw.map(p => add(H, rot(p, hr))), true, 7);
}
function hairPts(H, hr, messy, seed) {
  const raw = [[-62, 16], [-64, -28], [-50, -64], [-12, -82], [28, -76], [54, -56], [66, -30], [54, -30], [44, -22], [34, -38], [20, -26], [8, -40], [-6, -28], [-22, -38], [-34, -18], [-42, 6], [-52, 26]];
  const r = rng(seed);
  const pts = raw.map((p, i) => { const sp = (i < 7 ? 1 : .5) * messy; return [p[0] + (r() - .5) * 14 * sp, p[1] + (r() - .5) * 14 * sp - (i > 0 && i < 6 ? r() * 10 * messy : 0)]; });
  if (messy > .5) { pts.splice(2, 0, [-66, -56 - 10 * messy]); pts.splice(4, 0, [-34, -94]); }
  return spline(pts.map(p => add(H, rot(p, hr))), true, 5);
}
export function drawZhe(P, o, pose) {
  const day = o.mode === 'day', colK = day ? 'R' : 'T', C = P[colK], K = P.K, Y = P.Y, T = P.T, R = P.R;
  const q = pose || poseZhe(o), b = o.boil || 0, sd = day ? 100 : 200, SD = [-.65, .76];
  const HALO = 7, OUT = 5.5;
  each(P, c => { c.save(); c.translate(o.x, o.y - (o.jump || 0)); c.scale((o.face || 1) * (o.s || 1), o.s || 1); });
  const part = (pts, plate, w = OUT, hatch) => { knock(P, pts, HALO); if (plate) fill(P[plate], pts); if (hatch) clipTo(K, pts, hatch); inkLine(K, pts, true, w, SD); };
  const skin = (pts, w = OUT) => part(pts, null, w);

  // 後手（畫在身體後面）
  const arm = (A, sleeve, isF) => {
    const [el, wr] = A, s0 = isF ? q.sh.F : q.sh.B;
    const sl = limb(s0, el, wr, 34, 30, 27);
    part(wob(sl, 1.2, sd + (isF ? 3 : 4) + b * .3), sleeve, OUT, c => sideHatch(c, s0, el, [.8, .2], 14, 8, 3.2, sd + 9));
    carve(C, c => { const d = [wr[0] - el[0], wr[1] - el[1]], l = Math.hypot(...d) || 1, u = [d[0] / l, d[1] / l], n = [-u[1], u[0]]; for (let i = 1; i <= 2; i++) { const p = [wr[0] - u[0] * i * 6, wr[1] - u[1] * i * 6]; gouge(c, p[0] - n[0] * 12, p[1] - n[1] * 12, p[0] + n[0] * 12, p[1] + n[1] * 12, 1.8); } });
    const d = [wr[0] - el[0], wr[1] - el[1]], l = Math.hypot(...d) || 1, hand = [wr[0] + d[0] / l * 10, wr[1] + d[1] / l * 10];
    skin(wob(ell(hand[0], hand[1], 14, 13, 24), 1, sd + 6));
    return hand;
  };
  // 腳
  const leg = (Lg, hipP, isF) => {
    const [kn, an] = Lg;
    if (day) {
      part(wob(limb(hipP, kn, an, 38, 32, 28), 1.2, sd + (isF ? 11 : 12)), null, OUT, c => sideHatch(c, hipP, an, [.9, .1], 16, 8, 3, sd + 13));
      carve(K, () => {}); // 米色長褲：紙白
      // 球鞋：紙白 + 朱紅條 + 靛黑鞋底
      const sh = wob(spline([[an[0] - 18, an[1] - 4], [an[0] - 6, an[1] - 22], [an[0] + 16, an[1] - 18], [an[0] + 36, an[1] - 6], [an[0] + 34, an[1] + 4], [an[0] - 18, an[1] + 4]], true, 5), 1, sd + 14);
      part(sh, null, OUT);
      K.beginPath(); trace(K, [[an[0] - 20, an[1]], [an[0] + 36, an[1]], [an[0] + 35, an[1] + 6], [an[0] - 19, an[1] + 6]]); K.fill();
      R.beginPath(); gouge(R, an[0] - 4, an[1] - 8, an[0] + 22, an[1] - 13, 6); R.fill();
    } else {
      // 短褲以下光腿（紙白）+ 藍白拖
      part(wob(limb(hipP, kn, an, 30, 26, 22), 1, sd + (isF ? 11 : 12)), null, OUT, c => sideHatch(c, kn, an, [.9, .1], 10, 9, 2.6, sd + 13));
      const ft = wob(ell(an[0] + 10, an[1] - 5, 22, 8, 20), 1, sd + 15); skin(ft, 4);
      const sole = [[an[0] - 16, an[1] - 2], [an[0] + 38, an[1] - 2], [an[0] + 38, an[1] + 5], [an[0] - 16, an[1] + 5]];
      knock(P, sole, 4); fill(K, sole);
      const strap = wob(spline([[an[0] + 2, an[1] - 4], [an[0] + 10, an[1] - 17], [an[0] + 26, an[1] - 14], [an[0] + 30, an[1] - 4]], true, 4), 1, sd + 16);
      knock(P, strap, 3); fill(T, strap); carve(T, c => { for (let i = 0; i < 3; i++) gouge(c, an[0] + 6 + i * 8, an[1] - 14, an[0] + 8 + i * 8, an[1] - 5, 2.2); }); inkLine(K, strap, true, 3.5, SD);
    }
  };
  const hipB = [q.hip[0] - 15, q.hip[1]], hipF = [q.hip[0] + 15, q.hip[1]];

  // 帽子掉下來時在頭後面
  const hood = day ? 0 : (o.hood ?? 1);
  const H = q.head, hr = q.headRot;
  const hoodShape = (h) => {
    const up = [[-70, 34], [-80, -16], [-64, -70], [-16, -96], [34, -86], [62, -58], [64, -40], [48, -46], [26, -62], [-10, -70], [-42, -54], [-54, -16], [-48, 30]];
    const dn = [[-50, 38], [-72, 50], [-80, 76], [-62, 98], [-30, 104], [0, 98], [20, 86], [10, 76], [-8, 82], [-30, 80], [-48, 68], [-52, 54], [-44, 42]];
    const e = clamp(h, 0, 1.1);
    return spline(up.map((p, i) => add(H, rot(lerp2(dn[i], p, e), hr))), true, 6);
  };

  arm(q.armB, colK, false);
  leg(q.legB, hipB, false);
  // 身體（衣服）
  {
    const bag = day ? 0 : 6, hem = day ? 10 : 22;
    const raw = [[-52 - bag, hem], [-56 - bag, -56], [-58 - bag, -110], [-42, -138], [-16, -146], [18, -146], [44, -138], [56 + bag, -108], [54 + bag, -50], [56 + bag, hem], [0, hem + 6]];
    if (!day) { // 短褲
      const sh = spline([[-50, -10], [52, -10], [56, 40], [18, 46], [4, 30], [-10, 46], [-50, 42]].map(p => add(q.hip, p)), true, 5);
      part(wob(sh, 1, sd + 21), 'T', OUT, c => sideHatch(c, add(q.hip, [-50, -10]), add(q.hip, [-50, 44]), [1, 0], 16, 8, 3, sd + 22));
    } else { // 腰
      const sh = spline([[-46, -10], [48, -10], [48, 24], [-46, 24]].map(p => add(q.hip, p)), true, 3);
      part(sh, null, OUT);
    }
    leg(q.legF, hipF, true);
    const body = wob(spline(raw.map(p => q.TP(p)), true, 6), 1.4, sd + 20 + b * .3);
    part(body, colK, 6, c => { sideHatch(c, q.TP([-62 - bag, -120]), q.TP([-60 - bag, hem + 4]), rot([1, .15], q.lean), 26, 8.5, 4, sd + 23); });
    // 衣服細節
    if (day) {
      carve(C, c => { for (let i = 0; i < 12; i++) { const p = q.TP([-48 + i * 9, hem - 2]); gouge(c, p[0], p[1] - 14, p[0] + 1, p[1], 1.8); } });
      const col = [q.TP([-14, -146]), q.TP([4, -124]), q.TP([22, -146]), q.TP([8, -150])]; part(col, null, 4); // 白襯衫領
      carve(C, c => { const a = q.TP([-20, -104]), bb = q.TP([-6, -40]); gouge(c, a[0], a[1], bb[0], bb[1], 3); const a2 = q.TP([30, -96]), b2 = q.TP([22, -54]); gouge(c, a2[0], a2[1], b2[0], b2[1], 2.4); });
    } else {
      K.beginPath(); trace(K, spline([q.TP([-30, -36]), q.TP([-24, -6]), q.TP([34, -6]), q.TP([40, -36])], false, 6), false); K.lineWidth = 3.5; K.stroke(); // 口袋
      const sw = Math.sin((o.walkPh || 0) * 2) * 4 + (o.breath || 0) * 2;
      for (const sx of [-6, 16]) { const a = q.TP([sx, -138]), e = q.TP([sx + sw, -88]); K.lineWidth = 3; K.beginPath(); K.moveTo(a[0], a[1]); K.quadraticCurveTo(a[0] + sw, (a[1] + e[1]) / 2, e[0], e[1]); K.stroke(); skin(ell(e[0], e[1] + 5, 3.5, 6, 10), 2.5); }
      carve(C, c => { const a = q.TP([-24, -110]), bb = q.TP([-16, -60]); gouge(c, a[0], a[1], bb[0], bb[1], 3); const a2 = q.TP([36, -120]), b2 = q.TP([30, -64]); gouge(c, a2[0], a2[1], b2[0], b2[1], 2.4); });
    }
  }
  if (hood < .45 && !day) part(wob(hoodShape(hood), 1.2, sd + 30 + b * .3), 'T', OUT, c => sideHatch(c, add(H, [-84, 40]), add(H, [-40, 110]), [.7, -.6], 18, 8, 3, sd + 31));
  // 脖子
  skin([add(q.neck, [-12, 6]), add(q.neck, [14, 6]), add(H, rot([14, 50], hr)), add(H, rot([-12, 50], hr))], 4);
  if (!day && hood >= .45) { // 帽子背面殼
    const shell = wob(ell(H[0] - 10, H[1] - 6, 80, 84, 48), 1.4, sd + 32 + b * .3);
    part(shell, 'T', OUT, c => sideHatch(c, [H[0] - 92, H[1] - 60], [H[0] - 70, H[1] + 70], [1, .1], 22, 8, 3.5, sd + 33));
  }
  // 頭
  const head = wob(headPts(H, hr), 1.1, sd + 40 + b * .3);
  part(head, null, 6);
  const F = p => add(H, rot(p, hr));
  // 頭髮
  const hairP = wob(hairPts(H, hr, day ? .15 : 1, 7), 1.2, sd + 41 + b * .3);
  knock(P, hairP, 6); fill(K, hairP);
  carve(K, c => { const r = rng(sd + 42); for (let i = 0; i < 7; i++) { const a = F([-40 + i * 11, -70 + Math.abs(i - 3) * 4]), e = F([-50 + i * 13, -46 + r() * 8]); gouge(c, a[0], a[1], e[0], e[1], 2 + r() * 1.5); } });
  // 耳朵
  const ear = wob(spline([F([-30, -10]), F([-40, -4]), F([-40, 16]), F([-28, 20])], true, 5), 1, sd + 43);
  skin(ear, 4); K.beginPath(); { const a = F([-34, -2]), e = F([-32, 12]); gouge(K, a[0], a[1], e[0], e[1], 3); } K.fill();
  // 呆毛（兩人都有）
  const cw = (o.cowlick || 0), cb = F([-6, -78]);
  const cpts = spline([cb, add(cb, rot([12, -26], cw)), add(cb, rot([30, -40], cw * 1.3)), add(cb, rot([16, -52], cw * 1.6)), add(cb, rot([4, -42], cw * 1.8))], false, 6);
  const drawCow = () => { each(P, c => { c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); trace(c, cpts, false); c.stroke(); c.restore(); }); inkLine(K, cpts, false, 11, SD, .7, true); };
  if (day || hood < .45) drawCow();
  // 五官
  const E1 = F([14, -6]), E2 = F([46, -8]);
  const pu = o.pupil || [0, 0], eye = o.eye || 'open';
  K.lineCap = 'round'; K.lineJoin = 'round';
  if (o.lit) { // 臉被手電筒照：金黃 + 刻線
    clipTo(Y, head, c => { c.globalAlpha = 1; c.beginPath(); for (let i = -5; i < 6; i++) { const a = F([16, i * 11 - 4]), e = F([76, i * 11]); gouge(c, a[0], a[1], e[0], e[1], 4.5 * o.lit); } c.fill(); });
  }
  if (!day) { // 手機光從下往上：額頭陰影刻線（戴帽時）
    if (hood > .2) clipTo(K, head, c => { c.beginPath(); for (let i = 0; i < 9; i++) { const a = F([-20 + i * 9, -60]), e = F([-26 + i * 10, -22 + (i % 2) * 6]); gouge(c, a[0], a[1], e[0], e[1], 3.4 * hood); } c.fill(); });
  } else {
    R.beginPath(); for (let i = 0; i < 3; i++) { const a = F([0 + i * 6, 14]), e = F([6 + i * 6, 24]); gouge(R, a[0], a[1], e[0], e[1], 3); } R.fill(); // 腮紅
  }
  for (const [E, rr, far] of [[E1, 15, 0], [E2, 12, 1]]) {
    const ex = E[0] + pu[0] * 4, ey = E[1] + pu[1] * 3;
    K.beginPath();
    if (eye === 'closed') { gouge(K, E[0] - 8, E[1] + 2, E[0] + 8, E[1] + 2, 4); }
    else if (eye === 'sleepy') { K.ellipse(ex, ey + 3, 5, 4, 0, 0, 7); K.fill(); K.beginPath(); gouge(K, E[0] - 10, E[1] - 1, E[0] + 9, E[1] - 1, 4.5); }
    else if (eye === 'squint') { gouge(K, E[0] - 9, E[1] - 2, E[0] + 9, E[1] + 3, 5); }
    else if (eye === 'shock') { K.fill(); K.lineWidth = 2.6; K.beginPath(); K.ellipse(E[0], E[1], 9 - far * 2, 10 - far, 0, 0, 7); K.stroke(); K.beginPath(); K.arc(ex, ey, 2.6, 0, 7); }
    else if (eye === 'wide') { K.ellipse(ex, ey, 6, 8, 0, 0, 7); }
    else { K.ellipse(ex, ey, 5, 7, 0, 0, 7); }
    K.fill();
    if (!day) { K.beginPath(); gouge(K, E[0] - 9, E[1] + 13, E[0] + 9, E[1] + 13, 2.4); gouge(K, E[0] - 6, E[1] + 18, E[0] + 6, E[1] + 18, 1.6); K.fill(); } // 黑眼圈
    // 眼鏡框
    K.lineWidth = 3.4; K.beginPath(); K.ellipse(E[0], E[1], far ? rr * .8 : rr, rr, hr, 0, 7); K.stroke();
  }
  K.lineWidth = 3.2; K.beginPath(); { const a = add(E1, rot([15, -1], hr)), e = add(E2, rot([-10, -1], hr)); K.moveTo(a[0], a[1]); K.quadraticCurveTo((a[0] + e[0]) / 2, (a[1] + e[1]) / 2 - 4, e[0], e[1]); const t1 = add(E1, rot([-15, 0], hr)), t2 = F([-28, -2]); K.moveTo(t1[0], t1[1]); K.lineTo(t2[0], t2[1]); } K.stroke();
  // 眉毛
  const bw = o.brow || 0; // >0 上揚（驚）、<0 下壓（認真）
  K.beginPath(); { const a = F([0, -30 - bw * 6]), e = F([24, -32 - bw * 3 + (bw < 0 ? 6 : 0)]); gouge(K, a[0], a[1], e[0], e[1], 4.5); const a2 = F([38, -33 - bw * 3 + (bw < 0 ? 6 : 0)]), e2 = F([54, -30 - bw * 6]); gouge(K, a2[0], a2[1], e2[0], e2[1], 3.8); } K.fill();
  // 鼻、痣
  K.beginPath(); { const a = F([60, -2]), m = F([66, 10]), e = F([56, 14]); K.moveTo(a[0], a[1]); K.quadraticCurveTo(m[0], m[1], e[0], e[1]); K.lineWidth = 3; K.stroke(); }
  K.beginPath(); { const m = F([24, 18]); K.arc(m[0], m[1], 2.6, 0, 7); } K.fill();
  // 嘴
  const M = F([38, 36]), mo = o.mouth || 'flat';
  K.beginPath();
  if (mo === 'o') { K.ellipse(M[0], M[1], 5, 6, 0, 0, 7); K.fill(); }
  else if (mo === 'open' || mo === 'talk1') { K.ellipse(M[0], M[1] + 2, mo === 'open' ? 12 : 9, mo === 'open' ? 11 : 7, hr, 0, 7); K.fill(); }
  else if (mo === 'talk2') { gouge(K, M[0] - 9, M[1], M[0] + 8, M[1] + 1, 6); K.fill(); }
  else if (mo === 'yawn') { K.ellipse(M[0] - 2, M[1] + 4, 11, 16, hr, 0, 7); K.fill(); }
  else if (mo === 'wavy') { K.lineWidth = 3.2; K.moveTo(M[0] - 10, M[1]); for (let i = 1; i <= 4; i++) K.lineTo(M[0] - 10 + i * 5, M[1] + (i % 2 ? -3 : 3)); K.stroke(); }
  else { gouge(K, M[0] - 9, M[1] + 1, M[0] + 8, M[1], 3.6); K.fill(); }
  // 帽子戴著：蓋住頭髮，呆毛從帽沿下翹出來
  if (!day && hood >= .45) {
    const cap = wob(hoodShape(hood), 1.3, sd + 34 + b * .3);
    part(cap, 'T', 6.5, c => sideHatch(c, add(H, [-86, -70]), add(H, [-66, 40]), [1, .2], 22, 8, 3.6, sd + 35));
    carve(T, c => { const a = F([-30, -72]), e = F([-40, -20]); gouge(c, a[0], a[1], e[0], e[1], 3); const a2 = F([0, -80]), e2 = F([-14, -40]); gouge(c, a2[0], a2[1], e2[0], e2[1], 2.4); });
    const tb = F([44, -46]), tuft = spline([tb, add(tb, rot([16, -6], cw)), add(tb, rot([24, -18], cw)), add(tb, rot([16, -24], cw))], false, 6);
    each(P, c => { c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); trace(c, tuft, false); c.stroke(); c.restore(); });
    inkLine(K, tuft, false, 9, SD, .7, true);
  }
  if (o.sweat) { const s = F([-16, -40]), sw = spline([[s[0], s[1] - 14 * o.sweat], [s[0] + 7, s[1]], [s[0], s[1] + 6], [s[0] - 7, s[1]]], true, 5); knock(P, sw, 4); fill(T, sw); inkLine(K, sw, true, 3, SD); }
  // 前手 + 道具
  const handF = arm(q.armF, colK, true);
  const aim = o.itemAim || [handF[0] + 80, handF[1]];
  const ang = Math.atan2(aim[1] - handF[1], aim[0] - handF[0]);
  let tip = null;
  if (o.item === 'flashlight') {
    const pts = [[-16, -9], [34, -9], [52, -14], [52, 14], [34, 9], [-16, 9]].map(p => add(handF, rot(p, ang)));
    knock(P, pts, 6); fill(K, pts);
    carve(K, c => { const a = add(handF, rot([-10, -4], ang)), e = add(handF, rot([30, -4], ang)); gouge(c, a[0], a[1], e[0], e[1], 2.4); });
    const band = [[6, -9], [14, -9], [14, 9], [6, 9]].map(p => add(handF, rot(p, ang))); knock(P, band, 0, ['K']); fill(R, band);
    const lens = [[50, -12], [55, -12], [55, 12], [50, 12]].map(p => add(handF, rot(p, ang))); knock(P, lens, 0); if (o.on) fill(Y, lens);
    skin(wob(ell(handF[0], handF[1], 14, 13, 24), 1, sd + 6)); // 握把上的手
    tip = add(handF, rot([56, 0], ang));
  } else if (o.item === 'phone') {
    skin(wob(ell(handF[0], handF[1] + 4, 14, 13, 24), 1, sd + 6));
    const pa = -.25, pc = add(handF, [4, -20]);
    const pts = wob([[-15, -27], [15, -27], [15, 27], [-15, 27]].map(p => add(pc, rot(p, pa))), .8, sd + 50);
    knock(P, pts, 5); fill(K, pts);
    const scr = [[-11, -22], [11, -22], [11, 20], [-11, 20]].map(p => add(pc, rot(p, pa))); // 我們看到的是背面，螢幕光從邊緣漏出
    carve(K, c => { const p = add(pc, rot([-7, -18], pa)); c.arc(p[0], p[1], 3, 0, 7); });
    const g = o.glow ?? 1;
    if (g > 0) { Y.beginPath(); for (let i = 0; i < 9; i++) { const a = -2.75 + i * .3, r0 = 34, r1 = 50 + (i % 3) * 12; gouge(Y, pc[0] + Math.cos(a) * r0, pc[1] + Math.sin(a) * r0, pc[0] + Math.cos(a) * r1 * g, pc[1] + Math.sin(a) * r1 * g, 3.4); } Y.fill(); void scr; }
    const th = wob(ell(handF[0] + 8, handF[1] - 12, 6, 9, 16), .6, sd + 7); skin(th, 3.5); // 拇指
  }
  each(P, c => c.restore());
  const toWorld = p => [o.x + p[0] * (o.face || 1) * (o.s || 1), o.y - (o.jump || 0) + p[1] * (o.s || 1)];
  return { tip: tip && toWorld(tip), head: toWorld(H) };
}

// ---------- 灌木叢（前景） ----------
export function drawBush(P, o, t) {
  const { K, T } = P, r = rng(o.seed || 61), leaves = [];
  const core = wob(ell(o.x, o.y, o.rx * .86, o.ry * .86, 40, Math.PI, Math.PI * 2), 6, 63);
  knock(P, core); fill(K, core);
  for (let i = 0; i < 170; i++) {
    const a = Math.PI + r() * Math.PI, d = Math.pow(r(), .35);
    leaves.push({ x: o.x + Math.cos(a) * o.rx * d * 1.05, y: o.y + Math.sin(a) * o.ry * d + 10, a: a + (r() - .5) * .9, l: 40 + r() * 30, w: 15 + r() * 9, ph: r() * 6.28, back: i < 60 });
  }
  leaves.sort((p, q) => (p.back === q.back ? p.y - q.y : p.back ? -1 : 1));
  const shake = o.shake || 0;
  for (const L of leaves) {
    const sw = .05 * Math.sin(t * 1.9 + L.ph) + shake * Math.sin(t * 40 + L.ph) * .25, a = L.a + sw;
    const tip = [L.x + Math.cos(a) * L.l, L.y + Math.sin(a) * L.l], n = [-Math.sin(a) * L.w / 2, Math.cos(a) * L.w / 2], m = [(L.x + tip[0]) / 2, (L.y + tip[1]) / 2];
    const pts = spline([[L.x, L.y], [m[0] + n[0], m[1] + n[1]], tip, [m[0] - n[0], m[1] - n[1]]], true, 6);
    knock(P, pts, 4);
    if (L.back) { fill(K, pts); carve(K, c => gouge(c, L.x, L.y, tip[0], tip[1], 2)); }
    else { fill(T, pts); clipTo(K, pts, c => { c.beginPath(); gouge(c, m[0] - n[0] * 1.2, m[1] - n[1] * 1.2, tip[0], tip[1], L.w * .5); c.fill(); }); carve(T, c => gouge(c, L.x, L.y, lerp(L.x, tip[0], .85), lerp(L.y, tip[1], .85), 2.2)); inkLine(K, pts, true, 4, [-.6, .8]); }
  }
}
// 前景草叢
export function drawGrass(P, o, t) {
  const r = rng(o.seed || 71);
  for (let i = 0; i < o.n; i++) {
    const x = o.x + (r() - .5) * o.w, y = o.y + r() * 40, h = 60 + r() * 110, lean = (r() - .5) * .8 + .08 * Math.sin(t * 1.7 + i) , w = 7 + r() * 8;
    const tip = [x + Math.sin(lean) * h, y - Math.cos(lean) * h], mid = [x + Math.sin(lean * .5) * h * .55 + 4, y - h * .55];
    const pts = spline([[x - w, y], [mid[0] - w * .5, mid[1]], tip, [mid[0] + w * .5, mid[1]], [x + w, y]], true, 5);
    knock(P, pts, 4); fill(P.K, pts); carve(P.K, c => gouge(c, x, y - 6, lerp(x, tip[0], .8), lerp(y, tip[1], .8), 2));
  }
}
// 手電筒光束：K/T 刻空，留幾道 K 光芒，填金黃
export function drawBeam(P, from, to, rad, on, rays = 7) {
  if (!on) return;
  const d = [to[0] - from[0], to[1] - from[1]], l = Math.hypot(...d), u = [d[0] / l, d[1] / l], n = [-u[1], u[0]];
  for (let i = 0; i < rays; i++) {
    const k = (i + .5) / rays * 2 - 1, hw = rad / rays * .46, e = [to[0] + n[0] * rad * k, to[1] + n[1] * rad * k];
    const s0 = [from[0] + n[0] * 9 * k + u[0] * 6, from[1] + n[1] * 9 * k + u[1] * 6];
    const pts = [[s0[0] - n[0] * 1.5, s0[1] - n[1] * 1.5], [e[0] - n[0] * hw, e[1] - n[1] * hw], [e[0] + u[0] * hw * .8, e[1] + u[1] * hw * .8], [e[0] + n[0] * hw, e[1] + n[1] * hw], [s0[0] + n[0] * 1.5, s0[1] + n[1] * 1.5]];
    knock(P, pts, 0, ['K', 'T', 'R']); fill(P.Y, pts);
  }
  // 燈頭一圈亮暈
  const halo = ell(from[0], from[1], 16, 16, 20); knock(P, halo, 0, ['K', 'T', 'R']); fill(P.Y, halo);
}

// ---------- 字幕：米色紙條 + 說話者的章（白天=朱紅，半夜=青綠） ----------
export function drawSubtitle(ctx, sub, t) {
  const a = prog(t, sub.t0, sub.t0 + .17) * (1 - prog(t, sub.t1 - .2, sub.t1));
  if (a <= 0) return;
  const sc = 1 + .05 * (1 - easeOut(prog(t, sub.t0, sub.t0 + .17)));
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 992); ctx.scale(sc, sc);
  ctx.font = `bold 50px ${FONT_SERIF}`; const tw = ctx.measureText(sub.text).width;
  ctx.font = `bold 30px ${FONT_SANS}`; const nw = ctx.measureText(sub.speaker).width;
  const stampW = nw + 36, gap = 26, total = stampW + gap + tw, h = 96, bw = total + 80;
  const strip = wob([[-bw / 2, -h / 2], [bw / 2, -h / 2], [bw / 2, h / 2], [-bw / 2, h / 2]], 2, 91, true, 12);
  ctx.fillStyle = 'rgba(20,18,30,.35)'; ctx.beginPath(); trace(ctx, strip.map(p => [p[0] + 5, p[1] + 6])); ctx.fill();
  ctx.fillStyle = '#f2e8cf'; ctx.beginPath(); trace(ctx, strip); ctx.fill();
  ctx.strokeStyle = INK.K; ctx.lineWidth = 2.5; ctx.stroke();
  const x0 = -total / 2;
  const stamp = wob([[x0, -27], [x0 + stampW, -27], [x0 + stampW, 27], [x0, 27]], 1.6, 93, true, 8);
  ctx.fillStyle = sub.side === 'night' ? INK.T : INK.R; ctx.beginPath(); trace(ctx, stamp); ctx.fill();
  ctx.fillStyle = '#f6eedb'; ctx.font = `bold 30px ${FONT_SANS}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.fillText(sub.speaker, x0 + stampW / 2, 1);
  ctx.fillStyle = INK.K; ctx.font = `bold 50px ${FONT_SERIF}`; ctx.textAlign = 'left';
  ctx.fillText(sub.text, x0 + stampW + gap, 2);
  ctx.restore();
}

// ---------- 時間軸（這一鏡） ----------
const NIGHT_X = t => {
  if (t < 1.25) return 2120;
  const u = prog(t, 1.25, 3.62);
  return lerp(2120, 1252, 1 - (1 - u) ** 1.6);
};
function dayState(t) {
  const br = Math.sin(t * 6.283 / (t < 4.5 ? 2.2 : 1.5));
  let crouch = .9 + br * .02, x = 505, jump = 0, lean = 0;
  if (t > 3.3) crouch = lerp(.9, 1.08, easeInOut(prog(t, 3.3, 3.72)));
  if (t > 3.72) { const u = prog(t, 3.72, 4.0); crouch = lerp(1.08, -.1, easeOut(u)); x = lerp(505, 680, easeOut(prog(t, 3.72, 4.1))); }
  if (t > 4.0) crouch = lerp(-.1, 0, smooth(prog(t, 4.0, 4.25)));
  if (t > 4.1) x = 680 + spring(t, 4.1, -6, 14, 7);
  jump = 15 * Math.sin(Math.PI * prog(t, 4.55, 4.82));
  lean = t > 4.0 && t < 4.55 ? .05 : t >= 4.55 ? lerp(.05, -.06, easeOut(prog(t, 4.55, 4.75))) : 0;
  let pupil = [1, 0];
  if (t < 1.35) pupil = t < .35 ? [.3, 0] : t < .75 ? [-1, .2] : t < 1.0 ? [-.2, -.2] : [1, 0];
  let eye = 'open', brow = 0, mouth = 'flat';
  if (t > 1.6 && t < 3.72) { brow = -1; pupil = [1, .1]; }
  if (t > 3.72 && t < 4.55) { eye = 'wide'; brow = -1.2; mouth = 'open'; }
  if (t >= 4.55) { eye = 'shock'; brow = 1.4; mouth = 'o'; }
  if (t >= 5.2 && t < 7.3) { const k = Math.floor(t * 12) % 5; mouth = ['talk1', 'talk2', 'open', 'talk2', 'flat'][k]; eye = 'wide'; brow = .9; }
  if (t >= 7.3) { eye = 'wide'; brow = .9; mouth = 'flat'; }
  if (t >= 7.05 && t < 7.22) eye = 'closed';
  return { x, crouch, jump, lean, pupil, eye, brow, mouth, breath: br, cowlick: spring(t, 4.55, -.5, 16, 4) + spring(t, 3.9, .35, 13, 6) + .03 * br };
}
function nightState(t) {
  const x = NIGHT_X(t), walking = t > 1.25 && t < 3.62, br = Math.sin(t * 6.283 / 3.0);
  const dist = 2120 - x, ph = dist / 72 * Math.PI;
  let feet = [[-26, 0], [28, 0]], bob = 0;
  if (walking) {
    const f = (p) => [Math.cos(p) * 34, -Math.max(0, Math.sin(p)) * 16];
    feet = [f(ph + Math.PI), f(ph)]; bob = Math.abs(Math.sin(ph)) * 6;
  }
  const settle = spring(t, 3.62, .05, 12, 6);
  let lean = .14 + settle, tilt = .22, eye = 'sleepy', mouth = 'flat', pupil = [.5, .7], hood = 1, jump = 0, glow = 1;
  if (t > 2.3 && t < 2.95) { const u = prog(t, 2.3, 2.95); tilt = .22 - .3 * Math.sin(Math.PI * u); eye = 'closed'; mouth = u > .15 && u < .85 ? 'yawn' : 'flat'; }
  if (t > 3.6) { pupil = [.6, .5]; }
  if (t > 3.9 && t < 4.15) lean = lerp(.14, .02, easeInOut(prog(t, 3.9, 4.12)));          // 推之前往後蓄力
  if (t >= 4.15) { lean = lerp(.02, .06, smooth(prog(t, 4.15, 4.4))); tilt = lerp(.22, -.02, easeOut(prog(t, 4.15, 4.4))); eye = 'squint'; pupil = [1, -.2]; }
  if (t >= 4.55) { eye = 'shock'; mouth = 'o'; jump = 12 * Math.sin(Math.PI * prog(t, 4.55, 4.8)); lean = lerp(.06, -.04, easeOut(prog(t, 4.55, 4.7))); hood = 1 - backOut(prog(t, 4.6, 4.92), 1.2); }
  if (t >= 5.3) { mouth = 'wavy'; }
  if (t >= 6.4 && t < 6.55) eye = 'closed';
  if (t >= 6.95 && t < 7.3) glow = Math.floor(t * 12) % 2 ? 1.3 : .6;   // 手機跳通知
  return { x, y: groundY(x) - bob, feet, lean, tilt, eye, mouth, pupil, hood: clamp(hood, 0, 1), jump, glow, breath: br, walkPh: ph,
    cowlick: hood < .5 ? spring(t, 4.8, .6, 15, 3.5) + .03 * br : spring(t, 4.55, .3, 15, 5), sweat: t > 5.5 ? easeOut(prog(t, 5.5, 5.8)) : 0 };
}

// ---------- 主畫面 ----------
function init() {
  PAPER = buildPaper(); SPECK = buildSpeck(); FRAME = buildFrame();
  BG = {}; PL = {};
  for (const k of PLATES) { BG[k] = mk(W * BGS, H * BGS); PL[k] = mk(W, H); }
  const P = {}; for (const k of PLATES) { const c = BG[k].getContext('2d'); c.scale(BGS, BGS); c.fillStyle = c.strokeStyle = INK[k]; P[k] = c; }
  buildBG(P);
}
function camera(t) {
  const s = 1 + .035 * easeInOut(t / 4.5) + .125 * easeInOut(prog(t, 4.6, 8)) + .02 * spring(t, 4.55, 1, 9, 5);
  const fx = 975, fy = lerp(620, 540, easeInOut(prog(t, 4.6, 8)));
  return [s, fx - fx * s, fy - fy * s];
}
export async function draw(ctx, t0) {
  if (!PAPER) init();
  const t = Math.floor(t0 * 12 + 1e-6) / 12, pf = Math.floor(t0 * 12 + 1e-6), b = pf % 3;
  const P = {};
  const [s, tx, ty] = camera(t);
  for (const k of PLATES) { const c = PL[k].getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.setTransform(s, 0, 0, s, tx, ty); c.drawImage(BG[k], 0, 0, W, H); c.fillStyle = c.strokeStyle = INK[k]; P[k] = c; }

  drawSky(P, t);
  { const tick = t >= .75, k = tick ? spring(t, .75, .09, 22, 6) : 0; drawClock(P, tick ? 3 : 2 + 59 / 60, k); }
  // 手機光先從右邊溢進畫面
  if (t > .9 && t < 1.8) {
    const g = smooth(prog(t, .9, 1.4)) * (1 - prog(t, 1.5, 1.8)), cx = 1960, cy = groundY(1880) - 60;
    if (g > 0) {
      const rays = c => { for (let i = 0; i < 16; i++) { const a = Math.PI * .72 + i * .05, r0 = 40, r1 = 60 + 300 * g * (.6 + .4 * hash(i)); gouge(c, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 + 40, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 + 40, 4.5); } };
      carve(P.K, rays); P.Y.beginPath(); rays(P.Y); P.Y.fill();
    }
  }

  const ds = dayState(t), ns = nightState(t);
  // 白天阿哲的手臂目標（世界座標 → 本地）
  const dayO = { mode: 'day', x: ds.x, y: groundY(ds.x), face: 1, jump: ds.jump, crouch: ds.crouch, lean: ds.lean, eye: ds.eye, pupil: ds.pupil, brow: ds.brow, mouth: ds.mouth, breath: ds.breath, cowlick: ds.cowlick, boil: b, item: 'flashlight' };
  const toL = (o, w) => [(w[0] - o.x) / (o.face || 1), w[1] - (o.y - (o.jump || 0))];
  const nightHead = [ns.x - 20, ns.y - 395];
  let aimW, on = false;
  if (t < 3.72) { dayO.armF = [62, -150 + ds.crouch * 70]; dayO.armB = [70, -165 + ds.crouch * 80]; dayO.itemAim = [140, -260 + ds.crouch * 60]; dayO.feet = [[-50, 0], [44, 0]]; }
  else {
    const raise = easeOut(prog(t, 3.8, 4.05)), lower = 0;
    aimW = [lerp(nightHead[0], 1010, lower), lerp(nightHead[1] + 10, 560, lower)];
    const shoulderW = [ds.x + 30, groundY(ds.x) - ds.jump - 318];
    const dir = [aimW[0] - shoulderW[0], aimW[1] - shoulderW[1]], dl = Math.hypot(...dir);
    const handW = [shoulderW[0] + dir[0] / dl * 112, shoulderW[1] + dir[1] / dl * 112 - 26];
    dayO.armF = toL(dayO, [lerp(ds.x + 62, handW[0], raise), lerp(groundY(ds.x) - 150, handW[1], raise)]);
    dayO.itemAim = toL(dayO, aimW);
    dayO.armB = t < 4.55 ? [-36, -170] : [lerp(-36, -10, easeOut(prog(t, 4.55, 4.8))), lerp(-170, -215, easeOut(prog(t, 4.55, 4.8)))];
    dayO.feet = [[-34 + (t < 4.1 ? -16 : 0), 0], [34, 0]];
    on = t >= 4.04 && !(t >= 4.12 && t < 4.17);
  }
  dayO.on = on;
  const nightO = { mode: 'night', x: ns.x, y: ns.y, face: -1, jump: ns.jump, feet: ns.feet, lean: ns.lean, tilt: ns.tilt, eye: ns.eye, mouth: ns.mouth, pupil: ns.pupil, hood: ns.hood, breath: ns.breath, cowlick: ns.cowlick, boil: b, item: 'phone', glow: ns.glow, walkPh: ns.walkPh, sweat: ns.sweat };
  nightO.feet = ns.feet.map(([fx, fy]) => [fx, fy + groundY(ns.x - fx) - groundY(ns.x)]);
  const vib = ns.glow !== 1 ? (pf % 2 ? 2 : -2) : 0;
  nightO.armF = [52 + vib, -232 + ns.breath * 2]; nightO.itemAim = [140, -330];
  const reach = easeInOut(prog(t, 3.55, 3.85));
  nightO.armB = [lerp(-20, 76, reach), lerp(-150, -216, reach)];
  if (t >= 4.55) nightO.armB = [lerp(76, 66, easeOut(prog(t, 4.55, 4.75))), lerp(-216, -224, easeOut(prog(t, 4.55, 4.75)))];
  nightO.lit = on ? 1 : 0;

  // 石頭：晚上的手碰到時、兩人嚇一跳時晃一下
  const rockRot = spring(t, 3.85, .012, 10, 4) + spring(t, 4.6, -.016, 11, 3.5);
  const poolA = 0; // 範本保留：光落在石頭上的參數
  drawRock(P, { x: ROCK.x, base: ROCK.base, rot: rockRot, boil: b, pool: { x: 1010, y: 560, r: 92, a: poolA } });
  // 光束（在石頭前、人物後）
  if (on) {
    const pose = poseZhe(dayO), [el, wr] = pose.armF, dd = [wr[0] - el[0], wr[1] - el[1]], dl = Math.hypot(...dd) || 1;
    const hf = [wr[0] + dd[0] / dl * 10, wr[1] + dd[1] / dl * 10], aimL = dayO.itemAim, ang = Math.atan2(aimL[1] - hf[1], aimL[0] - hf[0]);
    const tip = [dayO.x + hf[0] + Math.cos(ang) * 54, dayO.y - dayO.jump + hf[1] + Math.sin(ang) * 54];
    drawBeam(P, tip, aimW, (Math.floor(t * 12) % 5 === 0 ? 70 : 76), true, 6);
  }
  // 小石子在最後滾下軌跡
  if (t > 6.9) {
    const u = prog(t, 6.9, 8.0), px = lerp(1150, 1700, easeIn(u) * .6 + u * .4), py = groundY(1120) + 18 + (px - 1120) / 780 * 250 + Math.sin((px - 1120) / 780 * 7) * 18 - Math.abs(Math.sin(u * 14)) * 10 * (1 - u);
    const pb = wob(ell(px, py, 11, 9, 18), 1, 5); knock(P, pb, 4); fill(P.K, pb); carve(P.K, c => { const a = u * 20; gouge(c, px + Math.cos(a) * 6, py + Math.sin(a) * 5, px - Math.cos(a) * 2, py - Math.sin(a) * 2, 2); });
  }
  const nInfo = drawZhe(P, nightO);
  const dInfo = drawZhe(P, dayO);
  // 灌木（白天阿哲躲的地方），他跳出來時晃動，掉一片葉子
  const shake = Math.exp(-4 * Math.max(0, t - 3.75)) * (t > 3.72 ? 1 : 0);
  drawBush(P, { x: 462, y: 850, rx: 200, ry: 300, shake }, t);
  if (t > 3.9) {
    const u = prog(t, 3.9, 6.2), lx = 560 + Math.sin(u * 9) * 30 + u * 40, ly = 640 + easeOut(u) * 210, a = Math.sin(u * 9) * .9;
    const tip = [lx + Math.cos(a) * 34, ly + Math.sin(a) * 34], n = [-Math.sin(a) * 8, Math.cos(a) * 8], m = [(lx + tip[0]) / 2, (ly + tip[1]) / 2];
    const lf = spline([[lx, ly], [m[0] + n[0], m[1] + n[1]], tip, [m[0] - n[0], m[1] - n[1]]], true, 5); knock(P, lf, 3); fill(P.T, lf); inkLine(P.K, lf, true, 3);
  }
  drawGrass(P, { x: 130, y: 1030, w: 300, n: 26, seed: 71 }, t);
  drawGrass(P, { x: 1830, y: 1030, w: 240, n: 20, seed: 73 }, t);
  // 愣住的放射刻線
  if (t >= 4.55 && t < 5.4) {
    const u = prog(t, 4.55, 5.4), len = 85 * Math.sin(Math.PI * Math.min(1, u * 1.6)) ** .7;
    for (const hc of [dInfo.head, nInfo.head]) carve(P.K, c => { for (let i = 0; i < 11; i++) { const a = -Math.PI * .95 + i * Math.PI * .9 / 10, r0 = 108 + 20 * u; gouge(c, hc[0] + Math.cos(a) * r0, hc[1] + Math.sin(a) * r0, hc[0] + Math.cos(a) * (r0 + len), hc[1] + Math.sin(a) * (r0 + len), 6.5); } });
  }

  // 合成：紙 → 每塊版（油墨斑駁、版框）以 multiply 疊上
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const po = [[0, 0], [37, 21], [14, 52], [61, 33]][pf % 4];
  ctx.drawImage(PAPER, -po[0], -po[1]);
  PLATES.forEach((k, i) => {
    const c = PL[k].getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(SPECK, -((pf * 53 + i * 37) % 150), -((pf * 31 + i * 71) % 150)); c.drawImage(FRAME, 0, 0);
    const j = hash(pf * 7 + i) < .5 ? 0 : 1;
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(PL[k], REG[k][0] + j * .5, REG[k][1]);
  });
  ctx.globalCompositeOperation = 'source-over';
  // 版框外鉛筆字
  ctx.fillStyle = 'rgba(80,76,70,.75)'; ctx.font = `15px ${FONT_SERIF}`; ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left'; ctx.fillText('凌晨三點 · 山頂', 34, H - 9);
  ctx.textAlign = 'right'; ctx.fillText('1 / 22', W - 34, H - 9);
  drawSubtitle(ctx, { speaker: '白天的阿哲', side: 'day', text: '「你為什麼每天晚上都把它推回來？」', t0: 5.05, t1: 8.3 }, t0);
}
