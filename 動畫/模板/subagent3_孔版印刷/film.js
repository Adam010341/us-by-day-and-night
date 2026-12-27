// 作息山 · 鏡 01 —— Risograph 三色孔版印刷風格模板
// 原理：場景先畫進「分色畫布」，R/G/B 三個通道分別是 藍/螢光粉/黃 三種油墨的濃度（0=紙，255=滿墨）。
// 後面用前蓋後的畫家演算法，自動做到真實孔版的「挖空」。最後 printPass() 把濃度轉成顆粒網點、
// 三色錯版、在紙色上相乘疊印。光源一律用 multiply（減藍粉）+ lighter（加黃）表現。
export const duration = 8;

const W = 1920, H = 1080;
const P = 24, SW = W + 2 * P, SH = H + 2 * P;      // 分色畫布留邊（錯版取樣用）
const BP = 16, MW = W + 2 * BP, MH = H + 2 * BP;   // 網點圖留邊（抖動用）
const MARGIN = 30;                                 // 印刷留白

// ---------- 油墨 ----------
export const INKS = { B: [0, 120, 191], P: [255, 72, 176], Y: [255, 232, 0] };
const PAPER = [244, 239, 228];
const MISREG = { B: [0, 0], P: [3, -2], Y: [-2, 3] };

// ---------- 小工具 ----------
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const easeIO = k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const easeOut = k => 1 - (1 - k) ** 3;
const easeIn = k => k * k * k;
const backOut = (k, s = 1.8) => { k = clamp(k) - 1; return 1 + (s + 1) * k * k * k + s * k * k; };
const seg = (t, a, b, f = easeIO) => f(clamp((t - a) / (b - a)));
const rnd = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + 0.123) * 43758.5453; return s - Math.floor(s); };
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const vnoise = (x, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(rnd(i, seed), rnd(i + 1, seed), u); };
const fbm = (x, seed) => vnoise(x, seed) * 0.55 + vnoise(x * 2.13, seed + 7) * 0.28 + vnoise(x * 4.7, seed + 13) * 0.17;
// 濃度色：b,p,y = 藍、粉、黃 0..1
const D = (b, p, y, a = 1) => `rgba(${Math.round(clamp(b) * 255)},${Math.round(clamp(p) * 255)},${Math.round(clamp(y) * 255)},${a})`;
const C = (c, a = 1) => D(c[0], c[1], c[2], a);
const mixC = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const OUTL = [1, 0.9, 0];          // 線稿：藍＋粉 疊出的深靛
const PAPERC = [0, 0, 0];

// 光：把一塊區域「照亮」= 減少藍/粉、增加黃。shape() 負責建路徑，fillA/fillB 可為漸層
function lightOn(s, shape, cut, add, gradFn) {
  s.save();
  s.globalCompositeOperation = 'multiply';
  shape(); s.fillStyle = gradFn ? gradFn('m', cut) : `rgb(${Math.round(255 * (1 - cut))},${Math.round(255 * (1 - cut))},255)`; s.fill();
  s.globalCompositeOperation = 'lighter';
  shape(); s.fillStyle = gradFn ? gradFn('a', add) : `rgb(0,0,${Math.round(255 * add)})`; s.fill();
  s.restore();
}
function radialLight(s, x, y, r, cut, add) {
  lightOn(s, () => { s.beginPath(); s.arc(x, y, r, 0, 7); }, cut, add, (kind, k) => {
    const g = s.createRadialGradient(x, y, 0, x, y, r);
    if (kind === 'm') { const v = Math.round(255 * (1 - k)); g.addColorStop(0, `rgb(${v},${v},255)`); g.addColorStop(0.45, `rgb(${Math.round(lerp(v, 255, 0.5))},${Math.round(lerp(v, 255, 0.5))},255)`); g.addColorStop(1, 'rgb(255,255,255)'); }
    else { const v = Math.round(255 * k); g.addColorStop(0, `rgb(0,0,${v})`); g.addColorStop(0.45, `rgb(0,0,${Math.round(v * 0.5)})`); g.addColorStop(1, 'rgb(0,0,0)'); }
    return g;
  });
}

// ---------- 場景幾何（世界座標＝鏡頭 1x 時的畫面座標） ----------
export const SCENE = {
  groundY: x => 770 + ((x - 960) / 900) ** 2 * 210,
  stone: { x: 960, r: 175 },
};
const gy = SCENE.groundY;
const stoneGeom = () => { const r = SCENE.stone.r; return { x: SCENE.stone.x, y: gy(SCENE.stone.x) - r + 18, r }; };

// ---------- 日夜調色盤 ----------
export const PAL = {
  night: {
    skyTop: [0.9, 0.24, 0], skyMid: [0.72, 0.3, 0], skyLow: [0.48, 0.48, 0.06],
    moon: [0, 0, 0.1], star: [0, 0, 0.22], halo: true,
    far: [0.5, 0.68, 0], farLit: [0.3, 0.5, 0.1], near: [0.78, 0.82, 0], nearLit: [0.5, 0.62, 0.12],
    cloud: [0.3, 0.3, 0.04], cloud2: [0.18, 0.26, 0.06],
    ground: [0.86, 0.62, 0], groundLow: [0.96, 0.84, 0], groundLit: [0.5, 0.42, 0.22], fore: [1, 1, 0], foreLit: [0.6, 0.85, 0.2], city: [0, 0.15, 1],
  },
  day: {
    skyTop: [0.42, 0, 0.04], skyMid: [0.25, 0.04, 0.12], skyLow: [0.06, 0.14, 0.34],
    moon: [0, 0.15, 1], star: null, halo: false,
    far: [0.4, 0.18, 0.05], farLit: [0.22, 0.1, 0.12], near: [0.55, 0.3, 0.12], nearLit: [0.32, 0.18, 0.25],
    cloud: [0, 0.04, 0.02], cloud2: [0.05, 0.1, 0.05],
    ground: [0.55, 0.28, 0.5], groundLow: [0.7, 0.4, 0.5], groundLit: [0.3, 0.12, 0.55], fore: [0.8, 0.55, 0.45], foreLit: [0.4, 0.3, 0.6], city: null,
  },
};

// ---------- 背景各層（畫在快取上，世界座標） ----------
function drawSky(s, pal) {
  const g = s.createLinearGradient(0, -160, 0, 920);
  g.addColorStop(0, C(pal.skyTop)); g.addColorStop(0.55, C(pal.skyMid)); g.addColorStop(1, C(pal.skyLow));
  s.fillStyle = g; s.fillRect(-240, -160, 2400, 1400);
  const mx = 330, my = 205, mr = 92;
  if (pal.halo) {            // 階梯式月暈：每圈乘一次
    for (const k of [4, 3, 2, 1]) {
      s.save(); s.globalCompositeOperation = 'multiply';
      s.fillStyle = 'rgb(222,232,255)'; s.beginPath(); s.arc(mx, my, mr + k * 48, 0, 7); s.fill(); s.restore();
    }
  }
  if (pal.star) {
    const r = rng(7);
    for (let i = 0; i < 170; i++) {
      const x = -240 + r() * 2400, y = -160 + r() * 860, rad = 0.9 + r() ** 3 * 2.6;
      if (Math.hypot(x - mx, y - my) < mr + 70) continue;
      s.fillStyle = C(r() < 0.25 ? [0, 0.1, 0.55] : pal.star); s.beginPath(); s.arc(x, y, rad, 0, 7); s.fill();
    }
  }
  // 月亮本體
  s.fillStyle = C(pal.moon); s.beginPath(); s.arc(mx, my, mr, 0, 7); s.fill();
  s.save(); s.beginPath(); s.arc(mx, my, mr, 0, 7); s.clip();
  const sh = s.createLinearGradient(mx - mr, my - mr, mx + mr, my + mr);
  sh.addColorStop(0, D(0, 0, 0, 0)); sh.addColorStop(0.62, D(0, 0, 0, 0)); sh.addColorStop(1, D(0.32, 0.14, 0.1, 1));
  s.fillStyle = sh; s.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  const cr = rng(11);
  for (let i = 0; i < (pal.halo ? 9 : 0); i++) { const a = cr() * 6.28, d = cr() * mr * 0.8; s.fillStyle = D(0.08, 0.22, 0.12, 0.9); s.beginPath(); s.ellipse(mx + Math.cos(a) * d, my + Math.sin(a) * d, 6 + cr() * 16, 5 + cr() * 12, cr(), 0, 7); s.fill(); }
  s.restore();
}

function ridgePath(s, base, amp, scale, seed) {
  const pts = [];
  for (let x = -240; x <= 2160; x += 6) {
    const n = fbm(x / scale, seed), ridge = 1 - Math.abs(n * 2 - 1), h = clamp((n - 0.22) / 0.56) ** 1.25;
    pts.push([x, base - amp * (h * 0.8 + ridge * 0.2)]);
  }
  return pts;
}
function drawRange(s, pts, col, lit, bottom, seed) {
  s.beginPath(); s.moveTo(-240, bottom); for (const [x, y] of pts) s.lineTo(x, y); s.lineTo(2160, bottom); s.closePath();
  s.fillStyle = C(col); s.fill();
  // 月光從左上：上坡（向左的面）刷亮線
  s.save(); s.clip();
  const r = rng(seed); s.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const slope = (y1 - y0) / (x1 - x0);
    if (slope > -0.05 || r() < 0.35) continue;
    const len = 18 + r() * 60;
    s.strokeStyle = C(lit); s.lineWidth = 2 + r() * 2.5;
    s.beginPath(); s.moveTo(x1, y1 + 3); s.lineTo(x1 + len * 0.55, y1 + len); s.stroke();
  }
  s.strokeStyle = C(lit); s.lineWidth = 3; s.beginPath(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y + 2) : s.moveTo(x, y + 2))); s.stroke();
  s.restore();
}
function drawFar(s, pal) {
  drawRange(s, ridgePath(s, 790, 250, 230, 3), pal.far, pal.farLit, 1240, 5);
  if (pal.city) {           // 山腳城市燈火
    const r = rng(21);
    for (let i = 0; i < 90; i++) {
      const side = r() < 0.5, x = side ? -200 + r() * 520 : 1520 + r() * 600, y = 905 + r() * 110;
      s.fillStyle = C(pal.city); s.beginPath(); s.arc(x, y, 1.2 + r() * 2, 0, 7); s.fill();
    }
  }
}
function drawNear(s, pal) { drawRange(s, ridgePath(s, 930, 190, 170, 9), pal.near, pal.nearLit, 1240, 15); }

function drawGround(s, pal) {
  const pts = [];
  for (let x = -240; x <= 2160; x += 5) pts.push([x, gy(x) + 7 * fbm(x / 45, 31) - 3]);
  s.beginPath(); s.moveTo(-240, 1300); pts.forEach(([x, y]) => s.lineTo(x, y)); s.lineTo(2160, 1300); s.closePath();
  const gg = s.createLinearGradient(0, 760, 0, 1100); gg.addColorStop(0, C(pal.ground)); gg.addColorStop(1, C(pal.groundLow));
  s.fillStyle = gg; s.fill();
  s.save(); s.clip();
  radialLight(s, 820, 790, 720, 0.3, 0.06);
  // 月光沿稜線的亮邊（左邊較亮）
  const lg = s.createLinearGradient(0, 0, 1920, 0);
  lg.addColorStop(0, C(pal.groundLit)); lg.addColorStop(1, C(mixC(pal.groundLit, pal.ground, 0.6)));
  s.strokeStyle = lg; s.lineWidth = 16; s.beginPath(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y + 4) : s.moveTo(x, y + 4))); s.stroke();
  // 地面筆觸：短弧線，越往下越稀
  const r = rng(41); s.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = -240 + r() * 2400, y0 = gy(x) + 14 + r() ** 1.6 * 320, len = 10 + r() * 26;
    s.strokeStyle = r() < 0.55 ? C(mixC(pal.groundLit, pal.ground, 0.2)) : C(pal.fore);
    s.lineWidth = 2 + r() * 2;
    s.beginPath(); s.moveTo(x, y0); s.quadraticCurveTo(x + len / 2, y0 - 4, x + len, y0 + 1); s.stroke();
  }
  // 小石頭
  for (let i = 0; i < 26; i++) {
    const x = -200 + r() * 2320, y = gy(x) + 6 + r() * 120, w = 10 + r() * 24;
    s.fillStyle = C([0.75, 0.62, 0.05]); s.beginPath(); s.ellipse(x, y, w, w * 0.55, 0, Math.PI, 0); s.fill();
    s.fillStyle = C(pal.groundLit); s.beginPath(); s.ellipse(x - w * 0.25, y - w * 0.3, w * 0.4, w * 0.15, -0.2, 0, 7); s.fill();
  }
  s.restore();
  // 稜線上的草剪影
  for (let i = 0; i < 70; i++) {
    const x = -200 + r() * 2320, y = gy(x) + 2, h = 10 + r() * 22;
    if (Math.abs(x - 960) < 230) continue;
    s.strokeStyle = C(pal.fore); s.lineWidth = 2.5;
    for (let k = -1; k <= 1; k++) { s.beginPath(); s.moveTo(x + k * 4, y); s.quadraticCurveTo(x + k * 6, y - h * 0.6, x + k * 10 + 3, y - h); s.stroke(); }
  }
  drawSign(s, 300);
  drawStakeout(s, 500);
}

// 山頂木牌
function drawSign(s, x) {
  const y = gy(x) + 4;
  s.save(); s.translate(x, y); s.rotate(-0.04);
  s.lineJoin = 'round';
  // 柱
  s.fillStyle = C(OUTL); s.fillRect(-13, -230, 26, 234);
  s.fillStyle = C([0.42, 0.62, 0.55]); s.fillRect(-8, -226, 16, 228);
  s.fillStyle = C([0.2, 0.42, 0.55]); s.fillRect(-8, -226, 5, 228);
  // 牌
  s.save(); s.translate(0, -205); s.rotate(0.05);
  s.fillStyle = C(OUTL); s.beginPath(); s.roundRect(-96, -52, 192, 104, 8); s.fill();
  s.fillStyle = C([0.08, 0.35, 0.72]); s.beginPath(); s.roundRect(-90, -46, 180, 92, 6); s.fill();
  s.fillStyle = C([0, 0.18, 0.5]); s.fillRect(-90, -46, 180, 12);
  s.strokeStyle = C([0.2, 0.5, 0.7]); s.lineWidth = 2;
  for (let k = 0; k < 5; k++) { s.beginPath(); s.moveTo(-84, -20 + k * 15); s.bezierCurveTo(-30, -24 + k * 15, 30, -16 + k * 15, 84, -21 + k * 15); s.stroke(); }
  s.fillStyle = C([1, 0.15, 0]); s.textAlign = 'center'; s.textBaseline = 'middle';
  s.font = '700 44px "Noto Serif CJK TC"'; s.fillText('作息山', 0, -10);
  s.font = '700 22px "Noto Sans CJK TC"'; s.fillText('山頂  ▲', 0, 28);
  s.restore();
  s.restore();
}
// 白天阿哲埋伏用的保溫瓶跟記錄本（本子上是失敗次數的「正」字）
function drawStakeout(s, x) {
  const y = gy(x) + 6;
  s.save(); s.translate(x, y);
  s.fillStyle = C([1, 0.9, 0]); s.beginPath(); s.ellipse(10, 2, 70, 10, 0, 0, 7); s.fill();
  // 本子
  s.save(); s.translate(-44, -12); s.rotate(-0.06); s.transform(1, 0, -0.35, 0.55, 0, 0);
  s.fillStyle = C(OUTL); s.fillRect(-62, -40, 124, 80);
  s.fillStyle = C(PAPERC); s.fillRect(-57, -35, 54, 70); s.fillRect(3, -35, 54, 70);
  s.fillStyle = C([1, 0.1, 0]); s.font = '700 24px "Noto Sans CJK TC"'; s.textBaseline = 'middle'; s.textAlign = 'center';
  s.fillText('正正', -30, -14); s.fillText('正丅', -30, 16); s.fillText('正正', 30, -14);
  s.restore();
  // 保溫瓶
  s.fillStyle = C(OUTL); s.beginPath(); s.roundRect(28, -66, 34, 70, 8); s.fill();
  s.fillStyle = C([0, 0.3, 1]); s.beginPath(); s.roundRect(32, -62, 26, 62, 6); s.fill();
  s.fillStyle = C([0, 0.05, 0.4]); s.fillRect(36, -56, 6, 50);
  s.fillStyle = C([0.3, 0.9, 0.7]); s.fillRect(32, -40, 26, 8);
  s.restore();
}

// ---------- 動態背景元件 ----------
function drawTwinkles(s, t) {
  const r = rng(77), st = Math.floor(t * 8);
  for (let i = 0; i < 16; i++) {
    const x = -100 + r() * 2100, y = -60 + r() * 600;
    if (Math.hypot(x - 330, y - 205) < 200) continue;
    const k = 0.35 + 0.65 * Math.abs(Math.sin(st * 0.9 + i * 2.3));
    const L = 5 + 9 * k, w = 1.6;
    s.fillStyle = C([0, 0.05, 0.5 + 0.4 * k]);
    s.beginPath(); s.moveTo(x, y - L); s.quadraticCurveTo(x + w, y - w, x + L, y); s.quadraticCurveTo(x + w, y + w, x, y + L);
    s.quadraticCurveTo(x - w, y + w, x - L, y); s.quadraticCurveTo(x - w, y - w, x, y - L); s.fill();
  }
}
function drawClouds(s, t, pal, band) {
  const r = rng(band ? 301 : 201), base = band ? 960 : 862, n = band ? 26 : 30, spd = band ? 16 : 9;
  s.save(); s.beginPath(); s.rect(-300, 0, 2600, base + 14); s.clip();
  s.fillStyle = C(band ? pal.cloud2 : pal.cloud);
  for (let i = 0; i < n; i++) {
    const cx = ((r() * 2700 + t * spd) % 2700) - 380, rad = 30 + r() * 40, cy = base - 8 - r() * 20;
    s.beginPath(); s.arc(cx, cy, rad, 0, 7); s.arc(cx + rad * 0.9, cy + 8, rad * 0.7, 0, 7); s.arc(cx - rad * 0.8, cy + 10, rad * 0.6, 0, 7); s.fill();
  }
  s.fillRect(-300, base, 2600, 14);
  s.restore();
  // 雲頂的月光線
  s.strokeStyle = C(mixC(pal.cloud, [0, 0, 0.25], 0.5)); s.lineWidth = 2;
}
function drawForeground(s, t, pal) {
  // 前景石塊
  for (const [rx, ry, rw, rh] of [[40, 1075, 170, 70], [1830, 1080, 150, 60]]) {
    s.fillStyle = C(pal.fore); s.beginPath(); s.ellipse(rx, ry, rw, rh, 0, Math.PI, 0); s.fill();
    s.strokeStyle = C(pal.foreLit); s.lineWidth = 4; s.beginPath(); s.ellipse(rx, ry, rw - 6, rh - 6, 0, Math.PI * 1.08, Math.PI * 1.45); s.stroke();
  }
  const tufts = [[-30, 40, 120], [70, 26, 90], [160, 18, 70], [1700, 22, 80], [1790, 34, 120], [1900, 40, 140], [1985, 28, 100]];
  const tq = Math.floor(t * 12) / 12;
  tufts.forEach(([bx, n, hMax], ti) => {
    for (let j = 0; j < n; j++) {
      const r1 = rnd(ti, j), r2 = rnd(ti + 9, j), x = bx + (r1 - 0.5) * 130, h = hMax * (0.45 + 0.55 * r2);
      const sway = Math.sin(tq * 1.7 + x * 0.013) * 10 * (h / hMax) + Math.sin(tq * 4.3 + j) * 2.5;
      const tipX = x + (r2 - 0.5) * 60 + sway, tipY = 1100 - h, w = 5 + r1 * 4;
      s.fillStyle = C(pal.fore);
      s.beginPath(); s.moveTo(x - w, 1110); s.quadraticCurveTo(x - w * 0.3, 1100 - h * 0.5, tipX, tipY);
      s.quadraticCurveTo(x + w * 0.3, 1100 - h * 0.5, x + w, 1110); s.fill();
      if (j % 3 === 0) { s.strokeStyle = C(pal.foreLit); s.lineWidth = 2.2; s.beginPath(); s.moveTo(x - w * 0.8, 1100); s.quadraticCurveTo(x - w * 0.6, 1100 - h * 0.5, tipX, tipY); s.stroke(); }
    }
  });
}
function drawMotes(s, t) {           // 月光裡飄的細塵
  for (let i = 0; i < 26; i++) {
    const sx = rnd(i, 3) * 2000 - 40, sp = 8 + rnd(i, 4) * 14;
    const y = 1000 - ((rnd(i, 5) * 900 + t * sp) % 900), x = sx + Math.sin(t * 0.8 + i) * 18;
    s.fillStyle = C([0, 0.05, 0.35]); s.beginPath(); s.arc(x, y, 1.6 + rnd(i, 6) * 1.6, 0, 7); s.fill();
  }
}

// ---------- 石頭 ----------
// opt: { labels:[上,下], wob:轉動弧度, lit:0..1 手電筒照到石頂的量 }
export function drawStone(s, st, opt = {}) {
  const { x, y, r } = st, labels = opt.labels || ['11 點睡', '7 點起'];
  // 地面陰影
  s.fillStyle = C([1, 0.92, 0]); s.beginPath(); s.ellipse(x + 20, y + r - 14, r * 1.12, 26, 0, 0, 7); s.fill();
  s.save(); s.translate(x, y); s.rotate(opt.wob || 0);
  const shape = () => {
    s.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2, rr = r * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 7 + 2));
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.97;
      i ? s.lineTo(px, py) : s.moveTo(px, py);
    }
    s.closePath();
  };
  shape(); s.strokeStyle = C(OUTL); s.lineWidth = 12; s.lineJoin = 'round'; s.stroke();
  const g = s.createRadialGradient(-r * 0.42, -r * 0.45, r * 0.08, -r * 0.1, -r * 0.1, r * 1.15);
  g.addColorStop(0, C([0.02, 0.3, 0.38])); g.addColorStop(0.5, C([0.22, 0.6, 0.3])); g.addColorStop(1, C([0.75, 0.75, 0.12]));
  shape(); s.fillStyle = g; s.fill();
  s.save(); shape(); s.clip();
  // 暗面交叉排線
  s.strokeStyle = C([0.95, 0.85, 0.05]); s.lineCap = 'round';
  for (let i = -12; i < 14; i++) {
    const ox = i * 16; s.lineWidth = 2.5;
    s.beginPath(); s.moveTo(ox + r * 0.35, -r); s.lineTo(ox + r * 0.35 + r * 0.9, r); s.globalAlpha = clamp((i + 2) / 10); s.stroke();
  }
  s.globalAlpha = 1;
  // 斑點與裂痕
  const rr = rng(55);
  for (let i = 0; i < 40; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * r * 0.95; s.fillStyle = C(rr() < 0.5 ? [0.85, 0.85, 0.1] : [0, 0.25, 0.45]); s.beginPath(); s.arc(Math.cos(a) * d, Math.sin(a) * d, 1.5 + rr() * 3, 0, 7); s.fill(); }
  s.strokeStyle = C(OUTL); s.lineWidth = 4;
  s.beginPath(); s.moveTo(r * 0.55, -r * 0.75); s.lineTo(r * 0.42, -r * 0.5); s.lineTo(r * 0.5, -r * 0.3); s.stroke();
  s.beginPath(); s.moveTo(-r * 0.9, r * 0.25); s.lineTo(-r * 0.68, r * 0.32); s.lineTo(-r * 0.62, r * 0.5); s.stroke();
  // 月光亮邊
  s.strokeStyle = C([0, 0.12, 0.35]); s.lineWidth = 7;
  s.beginPath(); s.arc(-8, -6, r * 0.93, Math.PI * 1.02, Math.PI * 1.48); s.stroke();
  // 刻字：亮字往右下錯開、深字壓上，看起來是刻進去的
  const carve = (txt, cx, cy, size, rot) => {
    s.save(); s.translate(cx, cy); s.rotate(rot); s.textAlign = 'center'; s.textBaseline = 'middle';
    s.font = `700 ${size}px "Noto Serif CJK TC"`;
    s.fillStyle = C([0, 0.12, 0.42]); s.fillText(txt, 3, 3);
    s.fillStyle = C([1, 0.95, 0.05]); s.fillText(txt, 0, 0);
    s.restore();
  };
  carve(labels[0], 14, -52, 72, -0.07);
  carve(labels[1], 18, 46, 72, -0.04);
  s.restore();
  if (opt.lit) {          // 手電筒掃過石頂
    lightOn(s, () => { shape(); }, 0.5 * opt.lit, 0.5 * opt.lit, (kind, k) => {
      const lg = s.createLinearGradient(0, -r, 0, -r * 0.45);
      const v = kind === 'm' ? Math.round(255 * (1 - k)) : Math.round(255 * k);
      if (kind === 'm') { lg.addColorStop(0, `rgb(${v},${v},255)`); lg.addColorStop(1, 'rgb(255,255,255)'); }
      else { lg.addColorStop(0, `rgb(0,0,${v})`); lg.addColorStop(1, 'rgb(0,0,0)'); }
      return lg;
    });
  }
  s.restore();
}

// ---------- 角色：阿哲 ----------
const LOOK = {
  day: { rimW: 7, hood: [0, 0.18, 1], hoodSh: [0.08, 0.52, 1], rim: [0, 0.02, 0.55], pants: [0.62, 0.14, 0], skin: [0, 0.2, 0.3], skinSh: [0.1, 0.42, 0.4], blush: true },
  night: { rimW: 11, hood: [0.94, 0.56, 0], hoodSh: [1, 0.82, 0], rim: [0.12, 0.1, 0.38], pants: [0.66, 0.8, 0.04], skin: [0.4, 0.3, 0.08], skinSh: [0.62, 0.5, 0.05], blush: false },
};
const SHOE = [0.15, 0.95, 0.75], SHOE_N = [0.3, 0.95, 0.65], HAIR = [1, 0.9, 0];

// 骨架：pose 的座標是角色本地座標（腳底中心為原點、往上為負、+x 是角色面朝的方向）
function ik(a, b, l1, l2, bend) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(1e-4, Math.hypot(dx, dy)), dm = Math.min(d, l1 + l2 - 0.5);
  const ux = dx / d, uy = dy / d, ca = (l1 * l1 - l2 * l2 + dm * dm) / (2 * dm), h = Math.sqrt(Math.max(0, l1 * l1 - ca * ca));
  return { j: [a[0] + ux * ca - uy * h * bend, a[1] + uy * ca + ux * h * bend], e: [a[0] + ux * dm, a[1] + uy * dm] };
}
export function rig(o) {
  const p = o.pose, lean = p.lean || 0, br = p.breathe || 0;
  const u = [Math.sin(lean), -Math.cos(lean)], v = [Math.cos(lean), Math.sin(lean)];
  const hip = p.hip, tl = 135 + br * 2.5;
  const sh = [hip[0] + u[0] * tl, hip[1] + u[1] * tl];
  const neck = [sh[0] + u[0] * 12, sh[1] + u[1] * 12];
  const ha = lean + (p.head || 0), hu = [Math.sin(ha), -Math.cos(ha)];
  const head = [neck[0] + hu[0] * 66, neck[1] + hu[1] * 66];
  const hipN = [hip[0] + v[0] * 14, hip[1] + v[1] * 14], hipF = [hip[0] - v[0] * 16, hip[1] - v[1] * 16];
  const ankN = [p.fn[0], p.fn[1] - 16], ankF = [p.ff[0], p.ff[1] - 16];
  const legN = ik(hipN, ankN, 100, 100, -1), legF = ik(hipF, ankF, 100, 100, -1);
  const shN = [sh[0] + v[0] * 30 - u[0] * 8, sh[1] + v[1] * 30 - u[1] * 8], shF = [sh[0] - v[0] * 34 - u[0] * 8, sh[1] - v[1] * 34 - u[1] * 8];
  const armN = ik(shN, p.hn, 84, 80, 1), armF = ik(shF, p.hf, 84, 80, 1);
  const W2 = (q) => [o.x + o.face * o.sc * q[0], o.y + o.sc * q[1]];
  return { u, v, hip, sh, neck, head, ha, hipN, hipF, ankN: legN.e, ankF: legF.e, kneeN: legN.j, kneeF: legF.j, shN, shF, elN: armN.j, elF: armF.j, handN: armN.e, handF: armF.e, W: W2 };
}
// 本地座標的光源方向：月亮在世界左上
const lightSide = o => -o.face;

function strokePath(s, pts) { s.beginPath(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); }
function limb(s, pts, w, col, rim, ls) {
  s.lineCap = 'round'; s.lineJoin = 'round';
  strokePath(s, pts); s.strokeStyle = C(OUTL); s.lineWidth = w + 10; s.stroke();
  strokePath(s, pts); s.strokeStyle = C(col); s.lineWidth = w; s.stroke();
  if (rim) { s.save(); s.translate(ls * w * 0.32, -w * 0.06); strokePath(s, pts); s.strokeStyle = C(rim); s.lineWidth = w * 0.3; s.stroke(); s.restore(); }
}
function part(s, build, fill, rim, ls, rw = 7) {
  build(); s.strokeStyle = C(OUTL); s.lineWidth = 10; s.lineJoin = 'round'; s.stroke();
  build(); s.fillStyle = rim ? C(rim) : fill; s.fill();
  if (rim) { s.save(); build(); s.clip(); s.translate(-ls * rw, 3); build(); s.fillStyle = fill; s.fill(); s.restore(); }
}

/* o = {
  x, y: 腳底世界座標；sc: 縮放；face: 1 朝右 / -1 朝左；who: 'day'|'night'；tod: 場景日夜
  pose: { hip:[x,y], lean, head, breathe, fn,ff:前後腳, hn,hf:前後手 }
  expr: { eye:0..1.4 張開度, look:[dx,dy], brow:-1 皺眉..1 挑眉, mouth:{kind:'flat'|'o'|'open'|'yawn'|'grit', amt}, sweat:0..1, blink }
  prop: { kind:'flashlight'|'phone', on:0..1, ang:本地角度 }
  sec: { cow: 呆毛擺動弧度, str: 帽繩擺動 }
} 回傳 rig（含世界座標轉換 W）與道具前端位置 */
export function drawAzhe(s, o) {
  const R = rig(o), L = LOOK[o.who], ls = lightSide(o), p = o.pose, e = o.expr || {}, pr = o.prop, sec = o.sec || {};
  const shoe = o.who === 'day' ? SHOE : SHOE_N;
  let tip = null;
  s.save(); s.translate(o.x, o.y); s.scale(o.face * o.sc, o.sc);
  // 腳下影子
  s.fillStyle = C([1, 0.92, 0]); s.beginPath(); s.ellipse((p.fn[0] + p.ff[0]) / 2, 4, 78, 12, 0, 0, 7); s.fill();
  // 後腳、後手
  limb(s, [R.hipF, R.kneeF, R.ankF], 38, mixC(L.pants, OUTL, 0.25), o.who === 'night' ? mixC(L.rim, L.pants, 0.5) : null, ls);
  drawShoe(s, R.ankF, mixC(shoe, OUTL, 0.2));
  limb(s, [R.shF, R.elF, R.handF], 30, L.hoodSh, o.who === 'night' ? mixC(L.rim, L.hoodSh, 0.4) : null, ls);
  drawHand(s, R.handF, L.skinSh);
  // 身體（帽T）
  const { u, v, hip, sh } = R, br = p.breathe || 0, wb = 1 + br * 0.025;
  const P2 = (a, b) => [hip[0] + v[0] * a + u[0] * b, hip[1] + v[1] * a + u[1] * b];
  const torso = () => {
    const hemB = P2(-62 * wb, -14), hemF = P2(64 * wb, -14), shB = P2(-46, 138), shF = P2(46, 138), bel = P2(80 * wb, 50), back = P2(-66 * wb, 60);
    s.beginPath(); s.moveTo(hemB[0], hemB[1]);
    s.quadraticCurveTo(back[0], back[1], shB[0], shB[1]);
    const top = P2(0, 150); s.quadraticCurveTo(top[0], top[1], shF[0], shF[1]);
    s.quadraticCurveTo(bel[0], bel[1], hemF[0], hemF[1]);
    const hm = P2(0, -22); s.quadraticCurveTo(hm[0], hm[1], hemB[0], hemB[1]); s.closePath();
  };
  const ga = P2(ls * 70, 60), gb = P2(-ls * 70, 60), tg = s.createLinearGradient(ga[0], ga[1], gb[0], gb[1]);
  tg.addColorStop(0, C(L.hood)); tg.addColorStop(0.55, C(L.hood)); tg.addColorStop(1, C(L.hoodSh));
  part(s, torso, tg, L.rim, ls, L.rimW);
  // 口袋、羅紋
  s.strokeStyle = C(mixC(L.hoodSh, OUTL, 0.5)); s.lineWidth = 4; s.lineCap = 'round';
  { const a = P2(-20, 18), b = P2(-24, 62), c = P2(50, 62), d = P2(58, 18); s.beginPath(); s.moveTo(a[0], a[1]); s.lineTo(b[0], b[1]); s.lineTo(c[0], c[1]); s.lineTo(d[0], d[1]); s.stroke(); }
  { const a = P2(-58, -2), b = P2(60, -2); s.beginPath(); s.moveTo(a[0], a[1]); s.lineTo(b[0], b[1]); s.stroke(); }
  // 放下的帽子（在脖子後）
  part(s, () => { const c = P2(-30, 132); s.beginPath(); s.ellipse(c[0], c[1], 40, 24, p.lean || 0, 0, 7); }, C(L.hoodSh), L.rim, ls, L.rimW);
  // 前腳
  limb(s, [R.hipN, R.kneeN, R.ankN], 40, L.pants, mixC(L.pants, [0, 0.1, 0.3], 0.5), ls);
  drawShoe(s, R.ankN, shoe);
  // 頭
  drawHead(s, R, o, L, e, sec, ls);
  // 帽繩
  const strA = sec.str || 0;
  for (const off of [8, 26]) {
    const a = P2(off, 128), len = 44;
    const b = [a[0] + Math.sin(strA + (p.lean || 0) * 0.6) * len, a[1] + Math.cos(strA) * len];
    s.strokeStyle = C(PAPERC); s.lineWidth = 4; s.beginPath(); s.moveTo(a[0], a[1]); s.lineTo(b[0], b[1]); s.stroke();
    s.fillStyle = C(OUTL); s.beginPath(); s.arc(b[0], b[1], 4, 0, 7); s.fill();
  }
  // 前手 + 道具
  limb(s, [R.shN, R.elN, R.handN], 32, L.hood, L.rim, ls);
  if (pr && pr.kind === 'flashlight') tip = drawFlashlight(s, R.handN, pr);
  drawHand(s, R.handN, L.skin);
  if (pr && pr.kind === 'phone' && pr.held) tip = drawPhone(s, R.handN, pr);
  s.restore();
  return { R, tip: tip ? R.W(tip) : null, head: R.W(R.head) };
}
function drawShoe(s, a, col) {
  s.save(); s.translate(a[0], a[1]);
  s.fillStyle = C(OUTL); s.beginPath(); s.ellipse(12, 8, 34, 17, 0, 0, 7); s.fill();
  s.fillStyle = C(col); s.beginPath(); s.ellipse(12, 5, 29, 12, 0, 0, 7); s.fill();
  s.fillStyle = C(PAPERC); s.fillRect(-16, 12, 56, 5);
  s.restore();
}
function drawHand(s, a, col) {
  s.fillStyle = C(OUTL); s.beginPath(); s.arc(a[0], a[1], 18, 0, 7); s.fill();
  s.fillStyle = C(col); s.beginPath(); s.arc(a[0], a[1], 13, 0, 7); s.fill();
}
function drawFlashlight(s, h, pr) {
  const a = pr.ang || 0, ca = Math.cos(a), sa = Math.sin(a);
  s.save(); s.translate(h[0], h[1]); s.rotate(a);
  s.fillStyle = C(OUTL); s.beginPath(); s.roundRect(-26, -12, 62, 24, 6); s.fill(); s.beginPath(); s.roundRect(30, -17, 18, 34, 5); s.fill();
  s.fillStyle = C([0.2, 0.25, 0.1]); s.fillRect(-22, -7, 50, 5);
  s.fillStyle = C(pr.on > 0.5 ? [0, 0, 0.15] : [0.1, 0.2, 0.5]); s.fillRect(44, -13, 4, 26);
  s.restore();
  return [h[0] + ca * 48, h[1] + sa * 48];
}
function drawPhone(s, h, pr) {
  // 螢幕朝向自己：觀眾看到手機背面，邊緣透出亮光
  s.save(); s.translate(h[0] + 6, h[1] - 16); s.rotate(-0.35);
  if (pr.on > 0.3) { s.fillStyle = C([0, 0, 0.7]); s.beginPath(); s.roundRect(-14, -26, 30, 50, 7); s.fill(); }
  s.fillStyle = C(OUTL); s.beginPath(); s.roundRect(-12, -24, 24, 44, 5); s.fill();
  s.fillStyle = C([0.6, 0.95, 0]); s.beginPath(); s.arc(-4, -15, 3.5, 0, 7); s.fill();
  s.restore();
  return [h[0] + 14, h[1] - 18];
}
function drawHead(s, R, o, L, e, sec, ls) {
  const night = o.who === 'night';
  s.save(); s.translate(R.head[0], R.head[1]); s.rotate(R.ha);
  // 後腦頭髮
  s.fillStyle = C(OUTL); s.beginPath(); s.ellipse(-8, -14, 74, 68, 0, 0, 7); s.fill();
  // 耳朵（後側）
  s.fillStyle = C(OUTL); s.beginPath(); s.ellipse(-38, 8, 17, 21, 0, 0, 7); s.fill();
  // 臉
  const face = () => { s.beginPath(); s.moveTo(-50, -10); s.bezierCurveTo(-56, 40, -20, 70, 22, 68); s.bezierCurveTo(52, 66, 66, 40, 66, 6); s.bezierCurveTo(66, -40, 30, -62, 0, -60); s.bezierCurveTo(-30, -60, -48, -40, -50, -10); s.closePath(); };
  const fg = s.createLinearGradient(ls * 60, -40, -ls * 60, 50);
  fg.addColorStop(0, C(L.skin)); fg.addColorStop(0.6, C(L.skin)); fg.addColorStop(1, C(L.skinSh));
  face(); s.strokeStyle = C(OUTL); s.lineWidth = 10; s.stroke(); face(); s.fillStyle = fg; s.fill();
  s.fillStyle = C(L.skin); s.beginPath(); s.ellipse(-38, 10, 11, 15, 0, 0, 7); s.fill();
  s.strokeStyle = C(L.skinSh); s.lineWidth = 3; s.beginPath(); s.arc(-38, 10, 6, -1.2, 1.4); s.stroke();
  // 腮紅
  if (L.blush) { s.fillStyle = C([0, 0.55, 0.25], 0.9); s.beginPath(); s.ellipse(50, 26, 11, 7, 0, 0, 7); s.fill(); s.beginPath(); s.ellipse(2, 28, 9, 6, 0, 0, 7); s.fill(); }
  // 前額頭髮與瀏海
  s.fillStyle = C(HAIR);
  s.beginPath(); s.moveTo(-60, 14); s.bezierCurveTo(-70, -50, -20, -82, 24, -72); s.bezierCurveTo(56, -64, 74, -36, 68, -14);
  s.lineTo(58, -26); s.lineTo(52, -12); s.lineTo(40, -30); s.lineTo(30, -16); s.lineTo(18, -34); s.lineTo(4, -20); s.lineTo(-8, -36);
  s.lineTo(-22, -22); s.lineTo(-34, -8); s.lineTo(-46, -14); s.lineTo(-50, 18); s.closePath(); s.fill();
  // 頭髮反光（月光側）
  s.strokeStyle = C([0.55, 0.45, 0.25]); s.lineWidth = 4; s.lineCap = 'round';
  s.beginPath(); ls < 0 ? s.arc(-8, -14, 66, Math.PI * 1.08, Math.PI * 1.38) : s.arc(-8, -14, 66, Math.PI * 1.62, Math.PI * 1.9); s.stroke();
  // 呆毛（兩個阿哲共同特徵）
  const cw = sec.cow || 0;
  s.save(); s.translate(-6, -72); s.rotate(cw);
  s.strokeStyle = C(HAIR); s.lineWidth = 9; s.beginPath(); s.moveTo(0, 6); s.bezierCurveTo(-4, -26, 22, -44, 30, -26); s.stroke();
  s.restore();
  if (night) {         // 半夜版多幾撮亂翹
    s.strokeStyle = C(HAIR); s.lineWidth = 6;
    s.beginPath(); s.moveTo(-52, -40); s.quadraticCurveTo(-74, -54, -80, -40); s.stroke();
    s.beginPath(); s.moveTo(40, -66); s.quadraticCurveTo(58, -86, 70, -78); s.stroke();
    s.beginPath(); s.moveTo(-64, -10); s.quadraticCurveTo(-86, -6, -88, 8); s.stroke();
  }
  // 眼睛 + 眼鏡
  const eye = e.eye == null ? 1 : e.eye, look = e.look || [0.6, 0];
  const eyes = [[6, -4, 0.82], [40, -4, 1]];
  for (const [ex, ey, k] of eyes) {
    s.save(); s.translate(ex, ey); s.scale(k, 1);
    const wide = Math.max(1, eye), ry = 12 * wide, rx = 10 * Math.min(1.2, wide);
    if (eye > 0.08) {
      s.save(); s.beginPath(); s.ellipse(0, 0, rx, ry, 0, 0, 7); s.clip();
      s.fillStyle = C(PAPERC); s.fillRect(-15, -20, 30, 40);
      const pr = eye > 1.15 ? 5 : 6.2;
      s.fillStyle = C(OUTL); s.beginPath(); s.arc(look[0] * 4, look[1] * 4 + 1, pr, 0, 7); s.fill();
      s.strokeStyle = C(OUTL); s.lineWidth = 4; s.beginPath(); s.ellipse(0, 0, rx, ry, 0, 0, 7); s.stroke();
      // 眼皮
      if (eye < 1) { const lid = -ry + 2 * ry * (1 - eye); s.fillStyle = C(L.skin); s.fillRect(-15, -22, 30, lid + 22); s.strokeStyle = C(OUTL); s.lineWidth = 3.5; s.beginPath(); s.moveTo(-12, lid); s.lineTo(12, lid); s.stroke(); }
      s.restore();
    } else { s.strokeStyle = C(OUTL); s.lineWidth = 4; s.beginPath(); s.moveTo(-10, 2); s.quadraticCurveTo(0, 6, 10, 2); s.stroke(); }
    if (night) { s.strokeStyle = C([0.7, 0.5, 0]); s.lineWidth = 3; s.beginPath(); s.arc(0, 8, 11, 0.35, Math.PI - 0.35); s.stroke(); s.beginPath(); s.arc(0, 13, 9, 0.6, Math.PI - 0.6); s.stroke(); }
    s.restore();
    // 眼鏡框
    s.strokeStyle = C(OUTL); s.lineWidth = 4.5; s.beginPath(); s.ellipse(ex, ey, 19 * k, 18, 0, 0, 7); s.stroke();
    s.strokeStyle = C([0, 0, 0.4], 0.9); s.lineWidth = 2.5; s.beginPath(); s.ellipse(ex, ey, 14 * k, 13, 0, 3.6, 4.4); s.stroke();
  }
  s.strokeStyle = C(OUTL); s.lineWidth = 4; s.beginPath(); s.moveTo(21, -6); s.quadraticCurveTo(24, -10, 21, -6); s.lineTo(22, -6); s.stroke();
  s.beginPath(); s.moveTo(-10, -6); s.lineTo(-36, -2); s.stroke();
  // 眉毛
  const brow = e.brow || 0;
  s.lineWidth = 6; s.lineCap = 'round';
  for (const [ex, k] of [[6, 0.82], [40, 1]]) {
    const inner = ex < 23 ? 1 : -1, by = -30 - brow * 6;
    const xi = ex + inner * 11 * k, xo = ex - inner * 11 * k;
    s.beginPath(); s.moveTo(xo, by - (brow > 0 ? 2 : 0)); s.lineTo(xi, by + (brow < 0 ? 7 : -3 * brow)); s.stroke();
  }
  // 鼻
  s.lineWidth = 3.5; s.beginPath(); s.moveTo(60, 6); s.quadraticCurveTo(70, 16, 58, 20); s.stroke();
  // 嘴
  const m = e.mouth || { kind: 'flat', amt: 0 }, mx = 36, my = 40;
  s.fillStyle = C(OUTL); s.strokeStyle = C(OUTL); s.lineWidth = 4;
  if (m.kind === 'flat') { s.beginPath(); s.moveTo(mx - 10, my); s.quadraticCurveTo(mx, my + 2, mx + 10, my - 1); s.stroke(); }
  else if (m.kind === 'grit') { s.beginPath(); s.moveTo(mx - 12, my + 2); s.lineTo(mx + 12, my - 2); s.stroke(); s.beginPath(); s.moveTo(mx - 10, my - 4); s.lineTo(mx - 12, my + 6); s.stroke(); }
  else if (m.kind === 'frown') { s.beginPath(); s.moveTo(mx - 10, my + 3); s.quadraticCurveTo(mx, my - 4, mx + 10, my + 2); s.stroke(); }
  else {
    const amt = m.amt == null ? 1 : m.amt;
    const rx = m.kind === 'yawn' ? 11 : m.kind === 'o' ? 5 + 2 * amt : 10, ry = m.kind === 'yawn' ? 6 + 16 * amt : m.kind === 'o' ? 5 + 3 * amt : 2 + 9 * amt;
    s.beginPath(); s.ellipse(mx, my + ry * 0.3, rx, ry, 0, 0, 7); s.fill();
    if (ry > 6) { s.fillStyle = C([0, 0.85, 0.35]); s.beginPath(); s.ellipse(mx + 1, my + ry * 0.85, rx * 0.6, ry * 0.32, 0, 0, 7); s.fill(); }
  }
  // 汗滴
  if (e.sweat > 0) {
    const sy = -44 + e.sweat * 34, sx = -26;
    s.save(); s.translate(sx, sy); s.scale(1.35, 1.35); s.translate(-sx, -sy);
    s.fillStyle = C(OUTL); s.beginPath(); s.moveTo(sx, sy - 16); s.quadraticCurveTo(sx + 12, sy + 2, sx, sy + 6); s.quadraticCurveTo(sx - 12, sy + 2, sx, sy - 16); s.fill();
    s.fillStyle = C([0, 0, 0.1]); s.beginPath(); s.moveTo(sx, sy - 11); s.quadraticCurveTo(sx + 8, sy + 1, sx, sy + 3); s.quadraticCurveTo(sx - 8, sy + 1, sx, sy - 11); s.fill();
    s.restore();
  }
  s.restore();
}

// ---------- 字幕 ----------
// sub = { who:'白天的阿哲', text:'…', tone:'day'|'night' }，k = 0..1 淡入（以油墨濃度淡入，會有顆粒感）
export function drawSubtitle(s, sub, k) {
  if (k <= 0) return;
  s.save(); s.globalAlpha = clamp(k);
  s.textBaseline = 'middle';
  s.font = '700 34px "Noto Sans CJK TC"'; const lw = s.measureText(sub.who).width;
  s.font = '700 54px "Noto Sans CJK TC"'; const tw = s.measureText(sub.text).width;
  const padX = 26, gap = 22, h = 86, labW = lw + 32, w = padX * 2 + labW + gap + tw;
  const x = Math.round(W / 2 - w / 2), y = 940;
  s.fillStyle = C([0, 1, 0]); s.fillRect(x + 10, y + 10, w, h);              // 螢光粉錯位底
  s.fillStyle = C(PAPERC); s.fillRect(x, y, w, h);                           // 紙色條
  s.strokeStyle = C([1, 0, 0]); s.lineWidth = 3; s.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  const day = sub.tone !== 'night';
  s.fillStyle = C(day ? [0, 0, 1] : [1, 0.25, 0]); s.fillRect(x + padX, y + 18, labW, h - 36);
  s.fillStyle = C(day ? [1, 0, 0] : PAPERC); s.font = '700 34px "Noto Sans CJK TC"'; s.fillText(sub.who, x + padX + 16, y + h / 2 + 1);
  s.fillStyle = C([1, 0, 0]); s.font = '700 54px "Noto Sans CJK TC"'; s.fillText(sub.text, x + padX + labW + gap, y + h / 2 + 2);
  s.restore();
}
// 印刷留白 + 十字對位標記 + 角落小字
export function drawPrintFrame(s, label) {
  s.fillStyle = '#000';
  s.fillRect(-P, -P, SW, MARGIN + P); s.fillRect(-P, H - MARGIN, SW, MARGIN + P);
  s.fillRect(-P, -P, MARGIN + P, SH); s.fillRect(W - MARGIN, -P, MARGIN + P, SH);
  s.strokeStyle = '#fff'; s.lineWidth = 1.6;
  for (const [x, y] of [[15, 15], [W - 15, 15], [15, H - 15], [W - 15, H - 15]]) {
    s.beginPath(); s.arc(x, y, 7, 0, 7); s.stroke(); s.beginPath(); s.moveTo(x - 12, y); s.lineTo(x + 12, y); s.moveTo(x, y - 12); s.lineTo(x, y + 12); s.stroke();
  }
  s.fillStyle = C([1, 0, 0]); s.font = '700 16px "Noto Sans CJK TC"'; s.textBaseline = 'middle'; s.fillText(label, 44, H - 15);
  const sw = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]];
  sw.forEach((c, i) => { s.fillStyle = C(c); s.fillRect(W - 44 - (6 - i) * 22, H - 22, 18, 14); });
}

// ---------- 印刷：濃度 → 網點顆粒 → 錯版疊印 ----------
let G = null;
function init() {
  if (G) return;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sep = mk(SW, SH), sctx = sep.getContext('2d', { willReadFrequently: true });
  // 網點閾值圖：網點 + 顆粒 + 大面積墨色不均
  const N = MW * MH, maps = {};
  const cfg = { B: [0.26, 7.5, 101], P: [1.31, 7.0, 202], Y: [0.0, 8.0, 303] };
  for (const key in cfg) {
    const [ang, per, seed] = cfg[key], r = rng(seed);
    const g = new Float32Array(N), tmp = new Float32Array(N);
    for (let i = 0; i < N; i++) g[i] = r();
    for (let y = 0; y < MH; y++) for (let x = 1; x < MW - 1; x++) { const i = y * MW + x; tmp[i] = (g[i - 1] + g[i] + g[i + 1]) / 3; }
    for (let y = 1; y < MH - 1; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x; g[i] = (tmp[i - MW] + tmp[i] + tmp[i + MW]) / 3; }
    const GW = Math.ceil(MW / 160) + 2, GH = Math.ceil(MH / 160) + 2, grid = new Float32Array(GW * GH);
    for (let i = 0; i < grid.length; i++) grid[i] = (r() - 0.5) * 0.14;
    const ca = Math.cos(ang), sa = Math.sin(ang), k = (2 * Math.PI) / per, out = new Uint8Array(N);
    for (let y = 0; y < MH; y++) {
      const gyf = y / 160, gy0 = Math.floor(gyf), fy = gyf - gy0;
      for (let x = 0; x < MW; x++) {
        const i = y * MW + x, uu = (x * ca + y * sa) * k, vv = (-x * sa + y * ca) * k;
        const dot = 0.5 + 0.25 * (Math.cos(uu) + Math.cos(vv));
        const grain = 0.5 + (g[i] - 0.5) * 2.6;
        const gxf = x / 160, gx0 = Math.floor(gxf), fx = gxf - gx0;
        const low = lerp(lerp(grid[gy0 * GW + gx0], grid[gy0 * GW + gx0 + 1], fx), lerp(grid[(gy0 + 1) * GW + gx0], grid[(gy0 + 1) * GW + gx0 + 1], fx), fy);
        out[i] = 22 + Math.round(clamp(0.4 * dot + 0.6 * grain + low) * 211);
      }
    }
    maps[key] = out;
  }
  const paper = new Int16Array(W * H), pr = rng(9);
  for (let i = 0; i < W * H; i++) paper[i] = Math.round((pr() - 0.5) * 9);
  const lut = new Float32Array(511);
  for (let i = 0; i < 511; i++) lut[i] = clamp((i - 255 + 20) / 40);
  const img = new ImageData(W, H); for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  // 背景快取（世界座標 -240..2160 × -160..1240）
  const cache = {};
  for (const tod of ['night', 'day']) {
    const mkL = fn => { const c = mk(2400, 1400), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2400, 1400); x.translate(240, 160); fn(x, PAL[tod]); return c; };
    cache[tod] = { sky: mkL(drawSky), far: null, near: null, ground: null, mkL };
  }
  G = { sep, sctx, maps, paper, lut, img, cache, mk };
}
function layerCache(tod, name) {
  const c = G.cache[tod];
  if (!c[name]) {
    const fn = { far: drawFar, near: drawNear, ground: drawGround }[name];
    const cv = G.mk(2400, 1400), x = cv.getContext('2d'); x.translate(240, 160); x.fillStyle = 'rgba(0,0,0,0)'; fn(x, PAL[tod]); c[name] = cv;
  }
  return c[name];
}
function printPass(ctx, t) {
  const sd = G.sctx.getImageData(0, 0, SW, SH).data, od = G.img.data, { maps, paper, lut } = G;
  const step = Math.floor(t * 12 + 1e-6);
  const bo = k => [Math.floor(rnd(step, k) * 2 * BP), Math.floor(rnd(step, k + 50) * 2 * BP)];
  const [bxB, byB] = bo(1), [bxP, byP] = bo(2), [bxY, byY] = bo(3);
  const tb = maps.B, tp = maps.P, ty = maps.Y;
  const kB = INKS.B.map(c => 1 - c / 255), kP = INKS.P.map(c => 1 - c / 255), kY = INKS.Y.map(c => 1 - c / 255);
  let oi = 0, pi = 0;
  for (let y = 0; y < H; y++) {
    let sb = ((y + P - MISREG.B[1]) * SW + (P - MISREG.B[0])) * 4;
    let sp = ((y + P - MISREG.P[1]) * SW + (P - MISREG.P[0])) * 4 + 1;
    let sy = ((y + P - MISREG.Y[1]) * SW + (P - MISREG.Y[0])) * 4 + 2;
    let mb = (y + byB) * MW + bxB, mp = (y + byP) * MW + bxP, my = (y + byY) * MW + bxY;
    for (let x = 0; x < W; x++) {
      const cb = lut[sd[sb] - tb[mb] + 255], cp = lut[sd[sp] - tp[mp] + 255], cy = lut[sd[sy] - ty[my] + 255];
      const n = paper[pi];
      const fr = (1 - cb * kB[0]) * (1 - cp * kP[0]) * (1 - cy * kY[0]);
      const fg = (1 - cb * kB[1]) * (1 - cp * kP[1]) * (1 - cy * kY[1]);
      const fb = (1 - cb * kB[2]) * (1 - cp * kP[2]) * (1 - cy * kY[2]);
      od[oi] = (PAPER[0] + n) * fr; od[oi + 1] = (PAPER[1] + n) * fg; od[oi + 2] = (PAPER[2] + n) * fb;
      sb += 4; sp += 4; sy += 4; mb++; mp++; my++; oi += 4; pi++;
    }
  }
  ctx.putImageData(G.img, 0, 0);
}

// ---------- 鏡頭 ----------
function camera(t) {
  const snap = seg(t, 4.08, 4.32, k => backOut(k, 1.4));
  return { z: 1.0 + 0.055 * easeIO(clamp(t / 8)) + 0.035 * snap, cx: 960 + 8 * t + 20 * snap, cy: 548 - 5 * t - 18 * snap };
}
function applyCam(s, cam, f) {
  const z = 1 + (cam.z - 1) * f;
  s.translate(960, 540); s.scale(z, z); s.translate(-(960 + (cam.cx - 960) * f), -(540 + (cam.cy - 540) * f));
}
function withCam(s, cam, f, fn) { s.save(); applyCam(s, cam, f); fn(); s.restore(); }

// ---------- 表演 ----------
const mixPose = (a, b, k) => { const o = {}; for (const key in a) { const x = a[key], y = b[key]; o[key] = Array.isArray(x) ? [lerp(x[0], y[0], k), lerp(x[1], y[1], k)] : typeof x === 'number' ? lerp(x, y, k) : x; } return o; };
const damp = (t, t0, f = 22, d = 5) => (t < t0 ? 0 : Math.exp(-(t - t0) * d) * Math.sin((t - t0) * f));

function dayActor(t, nHead) {
  const X = 688, Y = gy(X);
  const crouch = { hip: [-8, -98], lean: 0.5, head: -0.32, fn: [36, 0], ff: [-40, 0], hn: [92, -176], hf: [78, -166] };
  const duck = { hip: [-12, -88], lean: 0.58, head: -0.16, fn: [36, 0], ff: [-42, 0], hn: [100, -150], hf: [88, -142] };
  const coil = { hip: [-14, -80], lean: 0.62, head: -0.04, fn: [36, 0], ff: [-44, 0], hn: [96, -132], hf: [84, -126] };
  const stand = { hip: [0, -208], lean: -0.04, head: 0.0, fn: [40, 0], ff: [-44, 0], hn: [150, -372], hf: [128, -362] };
  const over = { hip: [2, -222], lean: -0.14, head: -0.06, fn: [40, -10], ff: [-44, -8], hn: [156, -390], hf: [132, -378] };
  let pose;
  if (t < 1.25) pose = { ...crouch };
  else if (t < 3.3) pose = mixPose(crouch, duck, seg(t, 1.25, 1.5, easeOut));
  else if (t < 3.52) pose = mixPose(duck, coil, seg(t, 3.3, 3.52));
  else if (t < 3.78) { const k = seg(t, 3.52, 3.78, easeOut); pose = mixPose(coil, over, k); pose.hn = [lerp(coil.hn[0], over.hn[0], easeOut(clamp(k * 1.3))), lerp(coil.hn[1], over.hn[1], easeOut(clamp(k * 1.3)))]; }
  else pose = mixPose(over, stand, seg(t, 3.78, 4.05));
  // 呼吸：躲著時淺而快，跳出來後大口
  const rate = t < 3.5 ? 1.3 : 0.9, amp = t < 3.5 ? 0.5 : 1;
  pose.breathe = amp * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * rate));
  if (t < 1.0) pose.head += 0.04 * Math.sin(t * 5);                     // 東張西望
  if (t > 1.02 && t < 1.25) pose.head -= 0.08 * Math.sin(seg(t, 1.02, 1.25) * Math.PI);   // 發現有人，頭一縮
  if (t > 1.5 && t < 3.3) { pose.hip = [pose.hip[0] + Math.sin(t * 40) * 0.8, pose.hip[1]]; }   // 緊張發抖
  if (t > 4.05) { const tr = Math.sin(t * 31) * 1.6 + Math.sin(t * 17) * 1.2; pose.hn = [pose.hn[0], pose.hn[1] + tr]; pose.hf = [pose.hf[0], pose.hf[1] + tr]; }
  // 表情
  let eye = 1, look = [0.9, -0.3], brow = 0, mouth = { kind: 'flat' };
  if (t < 1.0) look = [Math.sin(t * 3) > 0 ? 1 : 0.2, -0.3];
  if (t >= 1.0 && t < 1.5) { eye = 1.25; look = [1, -0.1]; brow = 0.8; mouth = { kind: 'o', amt: 0.3 }; }
  if (t >= 1.5 && t < 3.3) { eye = 1; look = [1, -0.5]; brow = -0.4; mouth = { kind: 'grit' }; }
  if (t >= 3.3 && t < 4.12) { eye = 0.85; look = [1, 0]; brow = -1; mouth = { kind: 'grit' }; }
  if (t >= 4.12) { eye = lerp(0.85, 1.3, seg(t, 4.12, 4.3, easeOut)); brow = lerp(-1, 1, seg(t, 4.12, 4.3)); look = [1, 0]; mouth = { kind: 'open', amt: 0.35 }; }
  if (t >= 4.75 && t < 7.15) { const st = Math.floor(t * 12); const pat = [0.2, 0.8, 0.5, 1, 0.3, 0.7, 0.9, 0.4, 0.6, 0.1]; mouth = { kind: 'open', amt: pat[st % pat.length] }; eye = 1.15; }
  if (t >= 7.15) { mouth = { kind: 'open', amt: 0.25 }; eye = 1.15; }
  const sweat = t > 1.6 && t < 3.3 ? seg(t, 1.6, 3.3, k => k) : 0;
  const cow = 0.12 * Math.sin(t * 2.4) + 0.5 * damp(t, 3.7) + 0.25 * damp(t, 1.05, 26, 7);
  const o = { x: X, y: Y, sc: 1, face: 1, who: 'day', tod: 'night', pose, expr: { eye, look, brow, mouth, sweat }, sec: { cow, str: 0.15 * Math.sin(t * 2) + 0.6 * damp(t, 3.7, 18, 4) }, prop: { kind: 'flashlight', on: 0, ang: 1.25 } };
  // 手電筒角度：蹲著朝下，起身後瞄準半夜阿哲的臉
  const R = rig(o), hw = R.W(R.handN);
  const aim = Math.atan2(nHead[1] - hw[1], (nHead[0] - hw[0]) * o.face);
  const ka = seg(t, 3.52, 3.82, easeOut);
  o.prop.ang = lerp(t < 1.25 ? 1.2 : 1.0, aim, ka);
  o.prop.on = t >= 3.82 && !(t >= 3.86 && t < 3.9) ? 1 : 0;
  return o;
}

function nightActor(t) {
  // 走上山：x 從畫外 2000 到 1270
  const k = clamp((t - 0.3) / 2.7), x = lerp(2080, 1270, 1 - (1 - k) ** 1.5);
  const Y = gy(x), dist = 2080 - x;
  let pose, phone = { kind: 'phone', on: 1, held: true };
  const ph = (dist / 330) * Math.PI * 2;
  const walk = {
    hip: [0, -186 - 5 * Math.abs(Math.sin(ph))], lean: 0.2, head: 0.28,
    fn: [70 * Math.sin(ph), -10 * Math.max(0, Math.cos(ph))], ff: [70 * Math.sin(ph + Math.PI), -10 * Math.max(0, Math.cos(ph + Math.PI))],
    hn: [64, -292], hf: [-6 + 30 * Math.sin(ph), -206],
  };
  const stance = { hip: [-6, -188], lean: 0.18, head: 0.2, fn: [30, 0], ff: [-24, 0], hn: [22, -214], hf: [-6, -206] };
  // 推石頭的手點（世界座標轉本地）
  const st = stoneGeom(), toL = (wx, wy) => [(wx - 1270) / -1, wy - gy(1270)];
  const hnS = toL(st.x + st.r * Math.cos(-0.56), st.y + st.r * Math.sin(-0.56)), hfS = toL(st.x + st.r * Math.cos(-0.35), st.y + st.r * Math.sin(-0.35));
  const reach = { hip: [-26, -180], lean: 0.46, head: 0.1, fn: [14, 0], ff: [-72, 0], hn: hnS, hf: hfS };
  const push = { hip: [-36, -174], lean: 0.54, head: 0.16, fn: [12, 0], ff: [-84, 0], hn: hnS, hf: hfS };
  const look = { hip: [-30, -180], lean: 0.36, head: -0.26, fn: [12, 0], ff: [-84, 0], hn: hnS, hf: hfS };
  const lookO = { ...look, head: -0.36, lean: 0.32 };
  walk.fn = [walk.fn[0], walk.fn[1] + gy(x - walk.fn[0]) - Y]; walk.ff = [walk.ff[0], walk.ff[1] + gy(x - walk.ff[0]) - Y];
  if (t < 3.0) pose = walk;
  else if (t < 3.18) { pose = mixPose(walk, stance, seg(t, 3.0, 3.18)); pose.fn = [lerp(walk.fn[0], 30, seg(t, 3.0, 3.18)), 0]; pose.ff = [lerp(walk.ff[0], -24, seg(t, 3.0, 3.18)), 0]; }
  else if (t < 3.5) pose = mixPose(stance, reach, seg(t, 3.18, 3.5));
  else if (t < 3.92) pose = mixPose(reach, push, seg(t, 3.5, 3.85));
  else if (t < 4.06) pose = mixPose(push, lookO, seg(t, 3.92, 4.06, easeOut));
  else pose = mixPose(lookO, look, seg(t, 4.06, 4.3));
  if (t >= 3.0) phone = { kind: 'phone', on: 1 - seg(t, 3.0, 3.12, k => k), held: t < 3.14 };
  if (t >= 3.0 && t < 3.14) pose.hn = mixPose({ a: [64, -292] }, { a: [22, -214] }, seg(t, 3.0, 3.14)).a;
  if (t >= 3.6 && t < 3.92) pose.hip = [pose.hip[0] + Math.sin(t * 50) * 1.2, pose.hip[1]];   // 用力發抖
  pose.breathe = (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * (t < 4 ? 0.7 : 1.4))) * (t < 4 ? 0.7 : 0.5);
  // 表情
  let eye = 0.5, lk = [0.4, 0.9], brow = -0.2, mouth = { kind: 'flat' };
  if (t >= 2.1 && t < 2.75) { const y = Math.sin(seg(t, 2.1, 2.75, k => k) * Math.PI); mouth = { kind: 'yawn', amt: y }; eye = 0.5 * (1 - y); pose.head -= 0.3 * y; }
  if (t >= 3.0 && t < 3.5) { eye = 0.45; lk = [1, 0.4]; }
  if (t >= 3.5 && t < 3.92) { eye = 0.3; lk = [1, 0]; brow = -0.8; mouth = { kind: 'grit' }; }
  if (t >= 3.92) { eye = lerp(0.3, 1.35, seg(t, 3.92, 4.05, easeOut)); lk = [1, -0.2]; brow = 1; mouth = { kind: 'o', amt: seg(t, 3.95, 4.15) }; }
  if (t >= 7.25 && t < 7.42) eye = 0.05;            // 眨一下眼
  const sweat = t > 5.0 ? seg(t, 5.0, 7.4, k => k) : 0;
  const cow = 0.1 * Math.sin(t * 1.7 + 1) + 0.18 * Math.sin(dist * 0.03) * (t < 3 ? 1 : 0) + 0.55 * damp(t, 3.95);
  return { x, y: Y, sc: 1, face: -1, who: 'night', tod: 'night', pose, expr: { eye, look: lk, brow, mouth, sweat }, sec: { cow, str: 0.25 * Math.sin(ph) * (t < 3 ? 1 : 0) + 0.5 * damp(t, 3.95, 16, 4) }, prop: phone };
}

// 驚嚇線（螢光粉）
function drawShock(s, x, y, k, side) {
  if (k <= 0) return;
  s.save(); s.translate(x, y); s.strokeStyle = C([0, 1, 0]); s.lineCap = 'round'; s.lineWidth = 8;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + side * (0.45 + i * 0.42), r0 = 92, r1 = 92 + 46 * k;
    s.beginPath(); s.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); s.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); s.stroke();
  }
  s.restore();
}
function drawBeam(s, a, b, k, t) {
  if (k <= 0) return;
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) + 160, ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  const ex = a[0] + ux * L, ey = a[1] + uy * L, w0 = 14, w1 = 150;
  const shape = () => { s.beginPath(); s.moveTo(a[0] - uy * w0, a[1] + ux * w0); s.lineTo(ex - uy * w1, ey + ux * w1); s.lineTo(ex + uy * w1, ey - ux * w1); s.lineTo(a[0] + uy * w0, a[1] - ux * w0); s.closePath(); };
  lightOn(s, shape, 0.5 * k, 0.5 * k, (kind, kk) => {
    const g = s.createLinearGradient(a[0], a[1], ex, ey);
    if (kind === 'm') { const v = Math.round(255 * (1 - kk)); g.addColorStop(0, `rgb(${v},${v},255)`); g.addColorStop(0.7, `rgb(${Math.round(lerp(v, 255, 0.4))},${Math.round(lerp(v, 255, 0.4))},255)`); g.addColorStop(1, 'rgb(255,255,255)'); }
    else { const v = Math.round(255 * kk); g.addColorStop(0, `rgb(0,0,${v})`); g.addColorStop(0.7, `rgb(0,0,${Math.round(v * 0.6)})`); g.addColorStop(1, 'rgb(0,0,0)'); }
    return g;
  });
  // 光束裡的灰塵
  s.save(); shape(); s.clip();
  for (let i = 0; i < 30; i++) {
    const f = (rnd(i, 1) + t * 0.05 * (0.5 + rnd(i, 2))) % 1, off = (rnd(i, 3) - 0.5) * 2 * lerp(w0, w1, f) * 0.8;
    const px = a[0] + ux * L * f - uy * off + Math.sin(t * 2 + i) * 4, py = a[1] + uy * L * f + ux * off + Math.cos(t * 1.7 + i) * 4;
    s.fillStyle = C([0, 0, 0.3]); s.beginPath(); s.arc(px, py, 1.6 + rnd(i, 4) * 1.8, 0, 7); s.fill();
  }
  s.restore();
}

// ---------- 主畫面 ----------
export const SHOT = { tod: 'night', label: '作息山  03:00  鏡 01 / 22', sub: { who: '白天的阿哲', text: '你為什麼每天晚上都把它推回來？', tone: 'day', t0: 4.6 } };

export async function draw(ctx, t) {
  init();
  const s = G.sctx, tod = SHOT.tod, pal = PAL[tod];
  const tq = Math.floor(t * 12 + 1e-6) / 12;         // 角色一拍二（12 張/秒），鏡頭與光線全速
  s.setTransform(1, 0, 0, 1, 0, 0); s.globalAlpha = 1; s.globalCompositeOperation = 'source-over';
  s.fillStyle = '#000'; s.fillRect(0, 0, SW, SH);
  s.translate(P, P);
  const cam = camera(t);
  withCam(s, cam, 0.12, () => { s.drawImage(G.cache[tod].sky, -240, -160); if (pal.star) drawTwinkles(s, t); });
  withCam(s, cam, 0.3, () => s.drawImage(layerCache(tod, 'far'), -240, -160));
  withCam(s, cam, 0.4, () => drawClouds(s, t, pal, 0));
  withCam(s, cam, 0.5, () => s.drawImage(layerCache(tod, 'near'), -240, -160));
  withCam(s, cam, 0.62, () => drawClouds(s, t, pal, 1));
  const N = nightActor(tq), nR = rig(N), nHeadW = nR.W(nR.head);
  const Dd = dayActor(tq, nHeadW);
  const st = stoneGeom();
  withCam(s, cam, 1, () => {
    s.drawImage(layerCache(tod, 'ground'), -240, -160);
    drawMotes(s, t);
    // 先算手電筒位置，光束畫在石頭後面（被石頭擋住）
    const beamOn = Dd.prop.on;
    let dInfo;
    const flick = beamOn ? 0.92 + 0.08 * Math.sin(t * 37) : 0;
    const dR = rig(Dd), hw = dR.W(dR.handN), tipW = [hw[0] + Math.cos(Dd.prop.ang) * 48 * Dd.face, hw[1] + Math.sin(Dd.prop.ang) * 48];
    drawBeam(s, tipW, nHeadW, flick, t);
    const wob = t > 3.6 && t < 3.92 ? Math.sin(t * 50) * 0.004 : 0;
    drawStone(s, st, { wob, lit: flick * 0.8 });
    const nInfo = drawAzhe(s, N);
    dInfo = drawAzhe(s, Dd);
    // 手機光照在臉上
    if (N.prop.on > 0 && nInfo.tip) radialLight(s, nInfo.tip[0], nInfo.tip[1] - 30, 170, 0.45 * N.prop.on, 0.55 * N.prop.on);
    // 手電筒打到臉上
    if (flick > 0) { radialLight(s, nHeadW[0], nHeadW[1], 165, 0.55 * flick, 0.65 * flick); radialLight(s, tipW[0], tipW[1], 40, 0.8, 0.9); }
    // 愣住的瞬間
    const sk = seg(t, 4.08, 4.24, k => backOut(k, 2.2)) * (1 - seg(t, 5.2, 5.5));
    drawShock(s, dInfo.head[0], dInfo.head[1], sk, 1);
    drawShock(s, nHeadW[0], nHeadW[1], sk, -1);
  });
  withCam(s, cam, 1.25, () => drawForeground(s, t, pal));
  s.setTransform(1, 0, 0, 1, P, P);
  drawSubtitle(s, SHOT.sub, seg(t, SHOT.sub.t0, SHOT.sub.t0 + 0.3, k => k));
  drawPrintFrame(s, SHOT.label);
  printPass(ctx, t);
}
