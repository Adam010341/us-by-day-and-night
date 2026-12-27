'use strict';
// 同一個場景換不同畫風。render() 的時間給 2000 + 場景*10 + 畫風編號。
let STYLE = null;
const INK = '#1d1b2a', PAPER = '#fffdf8';
const lumOf = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
const LINE_KEEP = { '#dd9b3b': '#ffc53a', '#b3742a': '#ffc53a', '#6b63c4': '#9a90ff', '#4b4497': '#9a90ff', '#2d2839': INK, '#3a2f42': INK, '#ffe08a': '#ffe27a', '#a9d3f5': '#bfe3ff', '#ffeec4': '#ffe27a', '#fff3c0': '#ffe27a', '#ff9d6b': INK, '#7a5148': PAPER, '#e8e6ff': PAPER };

// ---------- 攔截填色與描邊，做出墨線、紙片的感覺 ----------
{
  const P = CanvasRenderingContext2D.prototype, fill0 = P.fill, rect0 = P.fillRect, stroke0 = P.stroke;
  const scaleOf = c => { const m = c.getTransform(); return Math.hypot(m.a, m.b) || 1; };
  const soft = (c, s) => (typeof s === 'string' && s.startsWith('rgba')) || c.globalAlpha < .99 || c.globalCompositeOperation !== 'source-over';
  const lineColor = s => typeof s !== 'string' ? PAPER : LINE_KEEP[s] || (lumOf(s) < .26 ? '#2b2f5e' : PAPER);
  const outline = c => { c.save(); c.strokeStyle = INK; c.lineWidth = STYLE.ink / scaleOf(c); c.lineJoin = 'round'; stroke0.call(c); c.restore(); };
  const shade = c => { c.shadowColor = 'rgba(10,4,30,.62)'; c.shadowBlur = 20; c.shadowOffsetX = 7; c.shadowOffsetY = 15; };
  const lip = c => { c.save(); c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 2.6 / scaleOf(c); stroke0.call(c); c.restore(); };
  P.fill = function (...a) {
    if (!STYLE || !(STYLE.ink || STYLE.cut)) return fill0.apply(this, a);
    const s = this.fillStyle, sf = soft(this, s);
    if (STYLE.cut) { if (sf) return fill0.apply(this, a); this.save(); shade(this); fill0.apply(this, a); this.restore(); lip(this); return; }
    if (STYLE.plain) { if (sf) return; this.save(); this.fillStyle = lineColor(s); fill0.apply(this, a); this.restore(); outline(this); return; }
    fill0.apply(this, a); if (!sf) outline(this);
  };
  P.fillRect = function (x, y, w, h) {
    if (STYLE && STYLE.airy && w * h > 300000 && !soft(this, this.fillStyle)) { rect0.call(this, x, y, w, h); this.save(); this.fillStyle = `rgba(255,255,255,${STYLE.airy})`; rect0.call(this, x, y, w, h); this.restore(); return; }
    if (!STYLE || !STYLE.plain) return rect0.call(this, x, y, w, h);
    if (w < 3) return;
    const s = this.fillStyle; if (soft(this, s)) return;
    const big = w * h > 500000; this.save(); this.fillStyle = big && x >= W / 2 - 1 ? '#2b2f5e' : typeof s === 'string' ? lineColor(s) : PAPER; rect0.call(this, x, y, w, h);
    if (!big) { this.strokeStyle = INK; this.lineWidth = STYLE.ink / scaleOf(this); this.strokeRect(x, y, w, h); } this.restore();
  };
  P.stroke = function (...a) {
    if (!STYLE || !(STYLE.ink || STYLE.cut) || soft(this, this.strokeStyle) || this.lineWidth * scaleOf(this) < 15) { if (STYLE && STYLE.plain && typeof this.strokeStyle === 'string') { this.save(); if (this.strokeStyle.startsWith('rgba')) { this.restore(); return; } this.strokeStyle = INK; stroke0.apply(this, a); this.restore(); return; } return stroke0.apply(this, a); }
    this.save(); if (STYLE.cut) { shade(this); stroke0.apply(this, a); this.restore(); return; }
    const w = this.lineWidth, s = this.strokeStyle; if (Math.abs(w - 34) > .1) { this.strokeStyle = INK; this.lineWidth = w + 2 * STYLE.ink / scaleOf(this) * .8; stroke0.apply(this, a); }
    this.strokeStyle = STYLE.plain ? lineColor(s) : s; this.lineWidth = w; stroke0.apply(this, a); this.restore();
  };
}
{ const g0 = glow, l0 = layer; glow = (...a) => { if (!STYLE || !STYLE.noglow) g0(...a); }; layer = (c, d, t) => l0(c, d, STYLE && STYLE.notint ? null : t); }

// ---------- 雜訊與後製 ----------
const MAPS = {};
function field(n, seed, w = W, h = H) {
  const key = [n, seed, w].join(); if (MAPS[key]) return MAPS[key];
  const s = document.createElement('canvas'), m = Math.ceil(n * h / w); s.width = n; s.height = m; const q = s.getContext('2d'), d = q.createImageData(n, m), R = rng(seed); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = R() * 255; d.data[i + 3] = 255; } q.putImageData(d, 0, 0);
  const b = document.createElement('canvas'); b.width = w; b.height = h; const c = b.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, w, h); const a = c.getImageData(0, 0, w, h).data, out = new Float32Array(w * h); for (let i = 0; i < out.length; i++) out[i] = a[i * 4] / 255; return MAPS[key] = out;
}
function wobble(c, size, freq, seed) {
  let s = document.getElementById('wob'); if (!s) { document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute"><filter id="wob" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" numOctaves="2"/><feDisplacementMap in="SourceGraphic" xChannelSelector="R" yChannelSelector="G"/></filter></svg>'); s = document.getElementById('wob'); }
  s.children[0].setAttribute('baseFrequency', freq); s.children[0].setAttribute('seed', seed); s.children[1].setAttribute('scale', size);
  const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').drawImage(c.canvas, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = 'url(#wob)'; c.drawImage(t, 0, 0); c.filter = 'none';
}
function pixels(c, fn) { const im = c.getImageData(0, 0, W, H), d = im.data, src = new Uint8ClampedArray(d); fn(d, src); c.putImageData(im, 0, 0); }
function edges(src) { const L = new Float32Array(W * H), E = new Float32Array(W * H); for (let i = 0; i < L.length; i++) L[i] = src[i * 4] * .3 + src[i * 4 + 1] * .59 + src[i * 4 + 2] * .11; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; E[i] = Math.min(1, (Math.abs(L[i + 2] - L[i - 2]) + Math.abs(L[i + 2 * W] - L[i - 2 * W])) / 90); } return [L, E]; }

const STYLES = [
  { name: '現在的扁平插畫' },
  { name: '水彩繪本', noglow: true, post(c) {
    wobble(c, 13, .009, 3); const lo = field(9, 5), mid = field(38, 9), hi = field(960, 13), rim = field(34, 21);
    pixels(c, (d, s) => { const [, E] = edges(s); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const j = i * 4, den = .66 + .22 * lo[i] + .13 * mid[i], gr = 1 - .11 * (hi[i] - .35), pen = E[i] * (.34 + .5 * mid[i]), m = clamp((Math.min(x, W - x, (y) * 1, H - y) - 30 - 26 * rim[i]) / 9);
      for (let k = 0; k < 3; k++) { let v = 255 - (255 - (255 - (255 - s[j + k]) * .80)) * den; v *= gr; v = v * (1 - pen) + [74, 58, 72][k] * pen; d[j + k] = v * m + [250, 246, 236][k] * (1 - .05 * hi[i]) * (1 - m); } } }); } },
  { name: '剪紙', cut: true, notint: true, noglow: true, post(c) {
    const hi = field(960, 17), fib = field(420, 23); pixels(c, (d, s) => { for (let i = 0; i < W * H; i++) { const j = i * 4, e = (hi[i] - hi[Math.max(0, i - W - 1)]) * .30, g = 1 + e + (fib[i] - .5) * .09, l = s[j] * .3 + s[j + 1] * .59 + s[j + 2] * .11; for (let k = 0; k < 3; k++) d[j + k] = (l + (s[j + k] - l) * 1.16) * g; } }); } },
  { name: '鉛筆素描', notint: true, noglow: true, airy: .52, rock: 5, post(c) {
    wobble(c, 5, .02, 8); const hi = field(960, 31), mid = field(90, 37);
    pixels(c, (d, s) => { const [L, E] = edges(s); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const j = i * 4, r = s[j], g = s[j + 1], b = s[j + 2], D = 1 - Math.pow(L[i] / 255, .62), n = mid[i] * 5; let a = 0;
      const h = (p, q, f, th) => { if (D > th) { const v = Math.sin((x * p + y * q) * f + n); a = Math.max(a, clamp((v + .25) * 1.2) * clamp((D - th) * 4) * (.42 + .38 * D)); } };
      h(.8, .6, .62, .13); h(.55, .83, .58, .34); h(-.7, .71, .62, .50); a = Math.max(a * .82, clamp((D - .56) * 8) * .86, E[i] * .92); a *= .62 + .6 * hi[i];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, yel = sat > .5 && r > g && g > b && mx > 120 && r - g < 120 ? 1 : 0, vio = r > g && b > r + 60 && b > 130 ? 1 : 0, col = yel ? [246, 186, 52] : vio ? [128, 112, 224] : null, cw = col ? .55 + .45 * hi[i] : 0;
      for (let k = 0; k < 3; k++) { let v = [247, 243, 233][k] * (1 - .05 * hi[i]); if (col) v = v * (1 - cw) + col[k] * cw; d[j + k] = v * (1 - a) + [44, 42, 52][k] * a; } } }); } },
  { name: '像素遊戲', ink: 1.25, small: 6, notint: true, noglow: true },
  { name: '漫畫網點', ink: 7, notint: true, noglow: true, airy: .10, post(c) {
    pixels(c, (d, s) => { const A = Math.SQRT1_2, G = 11; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const j = i * 4, l = (s[j] * .3 + s[j + 1] * .59 + s[j + 2] * .11) / 255; if (l < .14) { d[j] = 24; d[j + 1] = 20; d[j + 2] = 38; continue; }
      const u = ((x * A + y * A) / G % 1 + 1) % 1 - .5, v = ((-x * A + y * A) / G % 1 + 1) % 1 - .5, dot = Math.hypot(u, v) < .66 * Math.sqrt(clamp(.80 - l)) ? 1 : 0;
      for (let k = 0; k < 3; k++) { const t = l * 255 + (s[j + k] - l * 255) * 1.45; d[j + k] = dot ? t * .80 : Math.min(255, t * 1.22 + 26); } } }); } },
  { name: '極簡線條', ink: 5.5, plain: true, notint: true, noglow: true, post(c) { wobble(c, 7, .010, 4); } }];

const PAL16 = ['#14122b', '#23224d', '#343a7d', '#4b4f96', '#6f76c4', '#a3a9e6', '#dcdff8', '#ffffff', '#4a3a4c', '#7b5560', '#b07f7a', '#f1caa9', '#d8a384', '#dd9b3b', '#ffc857', '#b3742a', '#fff0b8', '#3f62b0', '#5a8fd8', '#a9d3f5', '#565270', '#7d7997', '#a7a3bd', '#7a6fe0', '#4b4497', '#e2574c', '#8fc6ea', '#f8cf96', '#8e6a66', '#b98f79', '#343c60', '#465078'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function renderStyle(c, scene, key, subs) {
  const st = STYLES[key], [fn, who, text] = SCENES[scene]; STYLE = st; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (st.small) {
    const w = W / st.small, h = H / st.small, o = document.createElement('canvas'); o.width = w; o.height = h; const q = o.getContext('2d'); q.setTransform(1 / st.small, 0, 0, 1 / st.small, 0, 0); fn(q); STYLE = null;
    const im = q.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < w * h; i++) { const b = (BAYER[(i / w & 3) * 4 + (i % w & 3)] / 16 - .47) * 13, j = i * 4; let best = 1e9, m = 0; for (let p = 0; p < PAL16.length; p++) { const q = PAL16[p], e = (d[j] + b - q[0]) ** 2 * .3 + (d[j + 1] + b - q[1]) ** 2 * .59 + (d[j + 2] + b - q[2]) ** 2 * .22; if (e < best) { best = e; m = p; } } d[j] = PAL16[m][0]; d[j + 1] = PAL16[m][1]; d[j + 2] = PAL16[m][2]; } q.putImageData(im, 0, 0);
    c.imageSmoothingEnabled = false; c.drawImage(o, 0, 0, W, H); c.imageSmoothingEnabled = true;
  } else { fn(c); STYLE = null; c.setTransform(1, 0, 0, 1, 0, 0); if (st.post) st.post(c); else grain(c, 0); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; if (subs) subtitle(c, who, text, W / 2, 1);
}

// ---------- 比較用的場景：凌晨三點的房間 ----------
function sNight(c) {
  c.fillStyle = vgrad(c, 0, 850, [[0, '#2a2f68'], [1, '#4b4d8f']]); c.fillRect(0, 0, W, H); c.fillStyle = '#343061'; c.fillRect(0, 850, W, 230);
  c.fillStyle = '#8583bd'; rr(c, 800, 90, 420, 350, 10); c.fill(); c.fillStyle = '#141a4a'; c.fillRect(824, 114, 372, 302); c.save(); c.beginPath(); c.rect(824, 114, 372, 302); c.clip(); if (!STYLE || !STYLE.plain) stars(c, 260, 420, 14); ell(c, 1110, 210, 46, 46); c.fillStyle = '#ffeec4'; c.fill(); c.restore(); c.fillStyle = '#8583bd'; c.fillRect(1002, 114, 16, 302); c.fillRect(824, 256, 372, 16); c.fillRect(780, 434, 460, 20);
  rr(c, 96, 96, 262, 110, 16); c.fillStyle = '#14163a'; c.fill(); c.fillStyle = STYLE && STYLE.plain ? '#fff' : '#ff9d6b'; c.font = `900 68px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('03:00', 227, 154);
  c.fillStyle = '#6d5160'; rr(c, -60, 600, 78, 440, 14); c.fill(); c.fillStyle = '#8a6a72'; rr(c, -40, 900, 930, 120, 14); c.fill(); c.fillStyle = '#d8d3ec'; rr(c, -40, 818, 920, 108, 30); c.fill(); c.fillStyle = '#eeeaf8'; rr(c, 14, 734, 230, 112, 46); c.fill(); c.fillStyle = '#5a6db4'; smooth(c, [[320, 836], [560, 802], [880, 810], [900, 900], [880, 1004], [600, 986], [350, 1004], [285, 910]]); c.fill(); c.fillStyle = '#4e61a2'; smooth(c, [[600, 884], [880, 850], [900, 930], [880, 1004], [620, 986]]); c.fill();
  layer(c, l => sitter(l, { x: 540, y: 866, s: 1.62, hold: 'phone', eyes: .62, gaze: [0, 7], tilt: .04, drop: 6, mouth: 'flat', float: .4 }), l => { const g = l.createLinearGradient(320, 0, 780, 0); g.addColorStop(0, 'rgba(34,36,104,.40)'); g.addColorStop(1, 'rgba(34,36,104,.24)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); const p = l.createRadialGradient(540, 660, 30, 540, 660, 270); p.addColorStop(0, 'rgba(150,232,255,.46)'); p.addColorStop(1, 'rgba(120,214,255,0)'); l.fillStyle = p; l.fillRect(-100, -100, 2200, 1400); });
  c.fillStyle = 'rgba(16,14,44,.40)'; ell(c, 1420, 1002, 270, 30); c.fill();
  layer(c, l => stone(l, 1420, 770, 250, { rot: .12, notes: GOAL }), l => { const g = l.createLinearGradient(1170, 0, 1670, 0); g.addColorStop(0, 'rgba(130,190,240,.14)'); g.addColorStop(1, 'rgba(24,22,80,.44)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
}
const SCENES = [[sNight, '阿哲', '再滑五分鐘。'], [cTwo, '白天的阿哲', '你為什麼每天晚上都把它推回來？']];
