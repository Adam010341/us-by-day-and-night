// 粗筆刷線＋乾筆天空：線每秒重畫 8 次，人靠輪廓和動作在演
export const duration = 9.4;
const W = 1920, H = 1080, LINE = '#0c2c40', CREAM = '#f3f2dc', SANS = '"Noto Sans CJK TC",sans-serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => clamp((t - a) / (b - a)), io = x => x * x * (3 - 2 * x), out = x => 1 - (1 - x) ** 3, back = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const h = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
let BOIL = 0;
const rot = (p, a, o = [0, 0]) => [o[0] + p[0] * Math.cos(a) - p[1] * Math.sin(a), o[1] + p[0] * Math.sin(a) + p[1] * Math.cos(a)];

// ---------- 筆刷線 ----------
function samp(p, closed, step = 2.6) {
  const n = p.length, o = [], g = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  if (!closed) o.push(p[n - 1]); return o;
}
function wob(pts, seed, amp) { const s = seed * 17.3 + BOIL * 5.71; return pts.map((p, i) => { const u = i * .045 + s, k = Math.floor(u), f = io(u - k), nx = lerp(h(k), h(k + 1), f) - .5, ny = lerp(h(k + 71), h(k + 72), f) - .5; return [p[0] + nx * amp * 2, p[1] + ny * amp * 2]; }); }
function stroke(c, pts, w, seed, col = LINE, taper = 0) { c.beginPath(); const n = pts.length, s = seed * 31.7 + BOIL * 9.13; for (let i = 0; i < n; i++) { const a = h(i * 1.37 + s), b = h(i * 2.11 + s + 5); if (a < .025) continue; const e = taper ? Math.min(1, .35 + Math.min(i, n - 1 - i) / (n * taper)) : 1, r = w / 2 * (.80 + .42 * b) * e, x = pts[i][0] + (a - .5) * w * .26, y = pts[i][1] + (b - .5) * w * .26; c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.3); } c.fillStyle = col; c.fill(); }
const ink = (c, p, w, seed, o = {}) => stroke(c, wob(samp(p, o.closed), seed, o.amp ?? 1.5), w, seed, o.col, o.taper ?? (o.closed ? 0 : .18));
function shape(c, p, fill, w, seed, o = {}) { const q = wob(samp(p, true), seed, o.amp ?? 1.5); c.beginPath(); q.forEach((v, i) => i ? c.lineTo(...v) : c.moveTo(...v)); c.closePath(); c.fillStyle = fill; c.fill(); if (o.inside) { c.save(); c.clip(); o.inside(); c.restore(); } if (w) stroke(c, q, w, seed); }
function limb(c, a, b, d, w0, w1, col, lw, seed) { const n = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; }, n1 = n(a, b), n2 = n(b, d), m = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2], wm = (w0 + w1) / 2 * 1.06; shape(c, [[a[0] + n1[0] * w0, a[1] + n1[1] * w0], [b[0] + m[0] * wm, b[1] + m[1] * wm], [d[0] + n2[0] * w1, d[1] + n2[1] * w1], [d[0] - n2[0] * w1, d[1] - n2[1] * w1], [b[0] - m[0] * wm, b[1] - m[1] * wm], [a[0] - n1[0] * w0, a[1] - n1[1] * w0]], col, lw, seed); }

// ---------- 乾筆天空：雜訊切成幾個色階，邊緣留下刷毛的痕跡 ----------
const TB = new Float32Array(65536); for (let i = 0; i < 65536; i++) TB[i] = h(i * .731 + 3);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = io(x - i), g = io(y - j), q = (a, b) => TB[((a & 255) + (b & 255) * 256)]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
function paint(w, hh, cols, th, o = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; const c = cv.getContext('2d'), im = c.createImageData(w, hh), d = im.data, rgb = cols.map(k => [1, 3, 5].map(i => parseInt(k.slice(i, i + 2), 16))), A = o.ang ?? -.2, ca = Math.cos(A), sa = Math.sin(A), S = o.scale ?? 1, off = o.seed ?? 0;
  for (let y = 0, k = 0; y < hh; y++) for (let x = 0; x < w; x++, k += 4) {
    const wx = x + (vn(x / 190 + off, y / 120) - .5) * 84, wy = y + (vn(x / 230 + 40, y / 140 + off) - .5) * 54, u = (wx * ca + wy * sa) / S, v = (wy * ca - wx * sa) / S;
    let q = vn(u / 330 + off, v / 128) * .60 + vn(u / 170 + 9, v / 56 + off) * .27 + vn(u / 70 + off, v / 24 + 5) * .13;
    const br = vn(u / 95 + 30, v / 3.4 + off) - .5, gate = vn(u / 210 + 77, v / 90 + off), sp = TB[(x * 7 + y * 131 + off * 17) & 65535] - .5;
    q += br * (.05 + .20 * gate * gate) + sp * .018 + (o.bias ? o.bias(x / w, y / hh) : 0);
    let t = 0; while (t < th.length && q > th[t]) t++; const z = rgb[t]; d[k] = z[0]; d[k + 1] = z[1]; d[k + 2] = z[2]; d[k + 3] = 255;
  }
  c.putImageData(im, 0, 0); return cv;
}
let DAY, NIGHT, FD, FN, ST;
function setup() {
  DAY = paint(2100, 1080, ['#9fd3bf', '#bfe0c0', '#e3ebc2', '#f2f4de'], [.36, .45, .53], { seed: 3, bias: (x, y) => (y - .42) * .16 });
  NIGHT = paint(2100, 1080, ['#1f4a60', '#2c6072', '#417a82', '#6b9c96'], [.41, .52, .635], { seed: 21, bias: (x, y) => (y - .45) * .22 });
  FD = paint(2560, 860, ['#fbd468', '#f3c455', '#e4b44c'], [.56, .68], { seed: 8, scale: .8 }); FN = paint(2560, 860, ['#8b9a62', '#758753', '#5f7350'], [.50, .63], { seed: 9, scale: .8 });
  ST = [paint(420, 420, ['#e9ead6', '#c6cfc4', '#a3b3b0'], [.47, .60], { seed: 5, scale: .5, bias: (x, y) => (x + y - 1) * .24 }), paint(420, 420, ['#c3cfc6', '#93aaaa', '#6c8890'], [.45, .58], { seed: 5, scale: .5, bias: (x, y) => (y - x * .6 - .1) * .24 })];
}

// ---------- 山坡與草 ----------
function hill(c, f, tex, t, wind, seed, tall = []) {
  c.save(); c.beginPath(); c.moveTo(-60, H + 200); for (let x = -60; x <= W + 260; x += 12) c.lineTo(x, f(x) + (h(Math.floor(x / 12) + seed) - .5) * 5); c.lineTo(W + 260, H + 200); c.closePath(); c.clip(); c.drawImage(tex, -200, 430); c.restore();
  const g = (x, y, l, a, w, k) => { const s = Math.sin(t * 5 + x * .011) * wind + Math.sin(t * 8.3 + x * .03) * wind * .4, e = a + s; stroke(c, wob(samp([[x, y], [x + Math.cos(e) * l * .55, y + Math.sin(e) * l * .5], [x + Math.cos(e + .22) * l, y + Math.sin(e + .22) * l * .92]], false, 3), k, .6), w, k, '#23495a', .5); };
  for (let i = 0; i < 276; i++) { const x = -20 + i * 7.9 + h(i + seed) * 9; g(x, f(x) + 9 + h(i * 3 + seed) * 7, 16 + h(i * 5 + seed) * 25, -.72 - h(i * 7) * .4, 3.1, i + seed); }
  for (let j = 0; j < 9; j++) { const cx = h(j * 13 + seed) * W, cy = f(cx) + 70 + h(j * 17 + seed) * 210; for (let i = 0; i < 15; i++) g(cx + (i - 7) * 13 + h(i + j * 20) * 8, cy + Math.sin(i * .8 + j) * 12, 15 + h(i * 3 + j) * 22, -.8 - h(i + j) * .3, 3, 400 + j * 20 + i + seed); }
  for (const [x, n] of tall) for (let i = 0; i < n; i++) { const a = -1.32 + (h(i * 3 + x) - .5) * .6 + Math.sin(t * 3 + i) * .05, l = 90 + h(i + x) * 90, b = [x + (i - n / 2) * 15, f(x) + 14], e = [b[0] + Math.cos(a) * l, b[1] + Math.sin(a) * l]; ink(c, [b, [lerp(b[0], e[0], .5) - 5, lerp(b[1], e[1], .5)], e], 4, 900 + i + x, { col: '#23495a' }); if (i % 2 === 0) shape(c, [[e[0] - 5, e[1] + 9], [e[0] - 4, e[1] - 9], [e[0] + 3, e[1] - 14], [e[0] + 7, e[1] + 2]], '#f3c455', 2.6, 950 + i + x); }
}
// ---------- 石頭 ----------
const RP = [[-1, .06], [-.92, -.46], [-.60, -.84], [-.10, -1], [.44, -.90], [.84, -.54], [1, -.02], [.90, .52], [.52, .88], [-.06, .98], [-.62, .84], [-.93, .50]];
function rock(c, x, y, r, a, night, seed = 60) {
  const R = p => { const q = rot([p[0] * r, p[1] * r], a); return [x + q[0], y + q[1]]; };
  shape(c, RP.map(R), '#ccc', 9.5, seed, { amp: 2.2, inside: () => { c.translate(x, y); c.rotate(a * .0); c.drawImage(ST[night ? 1 : 0], -r * 1.15, -r * 1.15, r * 2.3, r * 2.3); } });
  ink(c, [[-.52, -.80], [-.40, -.50], [-.56, -.30]].map(R), 5, seed + 1); ink(c, [[.86, .10], [.62, .20], [.60, .46], [.44, .60]].map(R), 5, seed + 2); ink(c, [[-.86, .40], [-.62, .44], [-.52, .62]].map(R), 4.5, seed + 3); for (const [i, p] of [[.20, -.76], [.34, -.70], [-.74, .06], [-.70, .16], [.10, .80], [.24, .78]].entries()) ink(c, [R(p), R([p[0] + .07, p[1] + .05])], 4, seed + 4 + i);
  for (const [px, py, pa, col, s] of [[-.12, -.22, -.07, '#f7e9b0', '11 點睡'], [.08, .26, .06, night ? '#e39a78' : '#e98a66', '7 點起']]) { const o = R([px, py]), A = a + pa + (h(BOIL + px * 9) - .5) * .012, wd = r * (s.length > 4 ? .56 : .48), q = [[-wd, -r * .19], [wd * .98, -r * .20], [wd, r * .18], [-wd * .97, r * .20]].map(p => rot(p, A, o)); const pt = q.flatMap((v, i) => { const n = q[(i + 1) % 4]; return [v, [lerp(v[0], n[0], .06), lerp(v[1], n[1], .06)], [lerp(v[0], n[0], .94), lerp(v[1], n[1], .94)]]; }); shape(c, pt, col, 4.6, seed + 20 + px * 9, { amp: .8 }); c.save(); c.translate(...o); c.rotate(A); c.fillStyle = LINE; c.font = `900 ${r * .27}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, r * .005); c.restore(); }
}
// ---------- 阿哲：面向右，flip 後面向左 ----------
function azhe(c, o) {
  const { x, y, s = 1, flip = 1, col, shade, lean = 0, walk = null, crouch = 0, hands = [[40, -60], [30, -56]], head = 0, eye = 'dot', mouth = 0, slope = 0, seed = 200, t = 0, wind = 1 } = o;
  c.save(); c.translate(x, y); c.scale(s * flip, s); const hip = [-crouch * 16, -96 + crouch * 48], tor = p => rot(p, lean, hip), sh = tor([2, -96]);
  const legs = walk == null ? [[-17 - crouch * 8, 0], [20 + crouch * 12, 0]] : [0, Math.PI].map(k => [Math.sin(walk + k) * 43 - lean * 40, -Math.max(0, Math.cos(walk + k)) * 20]);
  const leg = (f, i) => { const F = [f[0], f[1] + f[0] * slope], k = [(hip[0] + F[0]) / 2 + 13 + crouch * 34, (hip[1] + F[1]) / 2 - 3 - crouch * 6]; stroke(c, wob(samp([[hip[0] + (i ? 11 : -11), hip[1] + 4], k, [F[0], F[1] - 8]]), seed + i, 1), 25, seed + i, i ? '#1d4256' : '#12364a'); shape(c, [[F[0] - 13, F[1] - 13], [F[0] + 8, F[1] - 15], [F[0] + 27, F[1] - 5], [F[0] + 27, F[1] + 2], [F[0] - 14, F[1] + 2]], CREAM, 4.6, seed + 4 + i, { amp: .8 }); };
  const arm = (hd, i) => { const S = tor([i ? -8 : 10, -84]), D = tor(hd), l = Math.hypot(D[0] - S[0], D[1] - S[1]), bend = Math.max(0, 118 - l) * .55, m = [(S[0] + D[0]) / 2 - (D[1] - S[1]) / (l || 1) * -bend * .2, (S[1] + D[1]) / 2 + bend * .62 + 5]; shape(c, [[D[0] - 7, D[1] - 9], [D[0] + 9, D[1] - 9], [D[0] + 14, D[1] + 1], [D[0] + 6, D[1] + 10], [D[0] - 8, D[1] + 8]], CREAM, 4.4, seed + 8 + i, { amp: .7 }); limb(c, S, m, D, 18, 13, i ? col : shade, 6, seed + 10 + i); };
  leg(legs[0], 0); arm(hands[1], 0); leg(legs[1], 1);
  const w = Math.sin(t * 6.1 + seed) * 4 * wind, pt = [[-40 - w, 18], [-49, -30], [-41, -78], [-22, -106], [8, -112], [31, -96], [41, -50], [42, 8 + w * .5], [22, 17], [-8, 21]].map(tor);
  shape(c, pt, col, 7, seed + 20, { inside: () => { c.fillStyle = shade; c.beginPath(); [[-60, 30], [-60, -110], [-34, -100], [-30, -50], [-16, -8], [-20, 40]].map(tor).forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.fill(); } });
  ink(c, [[-20, -20], [2, -14], [30, -20]].map(tor), 4, seed + 21); ink(c, [[12, -88], [14, -70], [11, -58]].map(tor), 3.6, seed + 22); ink(c, [[22, -88], [25, -72]].map(tor), 3.6, seed + 23);
  shape(c, [[-38, -92], [-46, -116], [-28, -134], [0, -132], [16, -114], [2, -100], [-18, -94]].map(tor), shade, 6.4, seed + 24);
  const hc = tor([7, -138]), hp = p => rot(p, lean * .35 + head, hc);
  shape(c, [[-22, -18], [8, -30], [25, -20], [28, -7], [40, 3], [29, 9], [29, 20], [14, 31], [-8, 26], [-22, 8]].map(hp), CREAM, 5.4, seed + 26, { amp: .9 });
  const g = Math.sin(t * 5.2 + seed) * 2.4 * wind; shape(c, [[31, -22], [22, -15], [15, -23], [8, -11], [0, -14], [-3, 4], [-11, 2], [-12, 20], [-22, 16], [-31, 21], [-39, 2], [-37 - g, -14], [-46 - g, -24], [-33, -33], [-34 - g, -46], [-15, -46], [-6 - g, -57], [6, -47], [22, -48], [35, -36]].map(hp), LINE, 5, seed + 27, { amp: .8 }); shape(c, [[-13, -1], [-8, -4], [-4, 1], [-7, 8], [-13, 7]].map(hp), CREAM, 3.2, seed + 28, { amp: .5 });
  const E = hp([19, -3]); if (eye === 'dot') { c.fillStyle = LINE; c.beginPath(); c.arc(...E, 3.7, 0, 7); c.fill(); } else if (eye === 'shut') ink(c, [hp([13, -2]), hp([19, 1]), hp([25, -2])], 3.4, seed + 29); else { c.beginPath(); c.arc(...E, 8.6, 0, 7); c.fillStyle = '#fffef4'; c.fill(); ink(c, [0, 1, 2, 3, 4, 5].map(i => [E[0] + Math.cos(i * 1.047) * 8.6, E[1] + Math.sin(i * 1.047) * 8.6]), 3.4, seed + 29, { closed: true, amp: .4 }); c.fillStyle = LINE; c.beginPath(); c.arc(E[0] + 2, E[1], 3, 0, 7); c.fill(); }
  if (eye === 'wide') ink(c, [hp([10, -19]), hp([18, -23]), hp([26, -19])], 3.6, seed + 30); if (o.tired) ink(c, [hp([12, 6]), hp([18, 9]), hp([24, 7])], 2.8, seed + 31);
  if (mouth > .12) { c.beginPath(); c.ellipse(...hp([24, 15]), 4.4, 2 + mouth * 5, 0, 0, 7); c.fillStyle = '#9c3b2c'; c.fill(); ink(c, [0, 1, 2, 3, 4, 5].map(i => { const m = hp([24, 15]); return [m[0] + Math.cos(i * 1.047) * 4.6, m[1] + Math.sin(i * 1.047) * (2 + mouth * 5)]; }), 2.6, seed + 32, { closed: true, amp: .3 }); } else ink(c, [hp([17, 17]), hp([26, 15])], 3.2, seed + 32);
  arm(hands[0], 1); c.restore();
}
const D = { col: '#d9633f', shade: '#b9492f' }, N = { col: '#a9a5d2', shade: '#7f7cb2' };
function flecks(c, t, n, seed) { for (let i = 0; i < n; i++) { const sp = 260 + h(i + seed) * 340, x = ((h(i * 3 + seed) * 2300 + t * sp) % 2300) - 150, y = 80 + h(i * 7 + seed) * 700 + Math.sin(t * 3 + i) * 26, a = t * 4 + i; ink(c, [[x, y], [x + Math.cos(a) * 9, y + Math.sin(a) * 7]], 4.6, 700 + i); } }
function subtitle(c, who, text, a) { if (a <= 0) return; c.save(); c.globalAlpha = a; c.font = `900 48px ${SANS}`; const w = c.measureText(text).width, tw = w + 250, x = (W - tw) / 2, y = 992; shape(c, [[x - 34, y - 44], [x - 22, y - 46], [x + tw * .5, y - 48], [x + tw + 20, y - 45], [x + tw + 32, y - 43], [x + tw + 34, y - 30], [x + tw + 35, y + 30], [x + tw + 32, y + 43], [x + tw + 20, y + 45], [x + tw * .5, y + 46], [x - 22, y + 45], [x - 35, y + 42], [x - 36, y + 30], [x - 35, y - 30]], CREAM, 6, 500, { amp: 1 }); c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `900 36px ${SANS}`; c.fillStyle = '#c4502f'; c.fillText(who, x + 4, y); c.font = `900 48px ${SANS}`; c.fillStyle = LINE; c.fillText(text, x + 236, y - 1); c.restore(); }
function card(c, a, b) { c.save(); c.textBaseline = 'alphabetic'; c.font = `900 74px ${SANS}`; c.lineJoin = 'round'; c.strokeStyle = CREAM; c.lineWidth = 14; c.strokeText(a, 92, 150); c.fillStyle = LINE; c.fillText(a, 92, 150); c.font = `900 40px ${SANS}`; c.lineWidth = 10; c.strokeText(b, 96, 212); c.fillStyle = '#c4502f'; c.fillText(b, 96, 212); c.restore(); }

export function draw(c, time) {
  if (!DAY) setup(); BOIL = Math.floor(time * 8); const t = Math.floor(time * 12) / 12;
  if (time < 4) { // 白天：推上去
    const f = x => 900 - (x + 60) * .165 - Math.sin(x / 520) * 24, sl = -.165, pulse = u => u + Math.sin(u * 6.283) * .105, d = pulse(t * 1.15) * 88, X = 800 + d, r = 158, cam = -d * .55;
    c.save(); c.translate(0, 6 * Math.sin(t * 3.6)); c.drawImage(DAY, -40 + cam * .12, -8); c.restore(); flecks(c, t, 9, 5);
    c.save(); c.translate(cam, -cam * sl * .6); c.scale(1.0, 1.0); const n = Math.hypot(1, sl), sx = X + r * 1.0, gy = f(sx), eff = Math.max(0, Math.cos(t * 1.15 * 6.283));
    rock(c, sx + sl * r * .92 / n, gy - r * .94, r, d / r * 1.0 - .35, false);
    azhe(c, { x: X - 118, y: f(X - 118) + 4, s: 1.42, ...D, lean: .56 + eff * .10, walk: t * 1.15 * 6.283, slope: sl, hands: [[66 - eff * 4, -92], [58 - eff * 4, -62]], head: -.10 + eff * .16, eye: eff > .6 ? 'shut' : 'dot', t, wind: 1.3 });
    if (eff > .35) for (const [i, q] of [[0, [-16, -40]], [1, [6, -58]], [2, [-34, -20]]]) { const e = seg(eff, .35, 1), bx = X - 42 + q[0] - e * 24, by = f(X - 118) - 330 + q[1] - e * 16; ink(c, [[bx, by], [bx - 7, by - 13]], 5, 610 + i); }
    hill(c, f, FD, t, .16, 1000, [[1290, 7], [330, 5]]); c.restore(); card(c, '第 1 天', '白天，推上去'); return;
  }
  const u = t - 4, U = time - 4, f = x => 812 + ((x - 960) / 960) ** 2 * 150 + Math.sin(x / 210) * 5, z = lerp(1.0, 1.17, io(seg(U, 1.7, 4.6))); // 半夜：撞見自己
  c.save(); c.translate(960, 600); c.scale(z, z); c.translate(-960, -600); c.drawImage(NIGHT, -90 + U * 4, -20);
  shape(c, Array.from({ length: 30 }, (_, i) => [1440 + Math.cos(i * .2094) * 116, 226 + Math.sin(i * .2094) * 116]), '#f4efc4', 0, 80, { amp: 2 }); flecks(c, u, 6, 55);
  const r = 168, jump = back(seg(u, 1.95, 2.35)), sh = u > 2 && u < 2.5 ? Math.sin(u * 60) * 3 : 0, arr = out(seg(u, .1, 1.75)), nx = lerp(1790, 1214, arr), wide = u > 2.1, blinkA = u > 3.5 && u < 3.62;

  azhe(c, { x: nx + (wide ? 16 * out(seg(u, 2.05, 2.3)) : 0), y: f(nx) + 4, s: 1.42, flip: -1, ...N, tired: true, lean: wide ? -.10 : lerp(.12, .34, seg(u, 1.4, 1.8)), walk: u < 1.7 ? u * 8.4 : null, slope: 0, hands: wide ? [[62, -110], [54, -84]] : [lerp2([24, -34], [72, -84], seg(u, 1.4, 1.75)), lerp2([10, -30], [66, -58], seg(u, 1.4, 1.75))], head: wide ? -.12 : .10, eye: wide ? (blinkA ? 'shut' : 'wide') : 'dot', seed: 300, t: u, wind: .8 });
  rock(c, 960 + sh, f(960) - r * .92, r, -.06, true);
  azhe(c, { x: lerp(640, 690, jump), y: f(660) + 4, s: 1.42, ...D, crouch: 1 - clamp(jump), lean: lerp(.62, -.02, jump), hands: jump > .3 ? [[70, -94 + Math.sin(u * 7) * 3], [20, -26]] : [[34, -44], [28, -30]], head: lerp(-.32, -.02, jump), eye: wide ? 'wide' : (u > .9 && u < 1.05 ? 'shut' : 'dot'), mouth: u > 2.75 && u < 4.9 ? Math.abs(Math.sin(u * 9.1)) * (.45 + .55 * Math.sin(u * 3.3) ** 2) : 0, seed: 200, t: u, wind: .8 });
  if (u > 2.05 && u < 2.8) for (const [x, k] of [[700, -1], [1226, 1]]) for (let i = 0; i < 3; i++) { const a = -1.57 + (i - 1) * .42, e = out(seg(u, 2.05, 2.25)), y0 = f(660) - 392; ink(c, [[x + Math.cos(a) * 26, y0 + Math.sin(a) * 26], [x + Math.cos(a) * (30 + 34 * e), y0 + Math.sin(a) * (30 + 34 * e)]], 7, 640 + i + k); }
  hill(c, f, FN, u, .10, 2000, [[540, 9], [1450, 6]]); c.restore(); card(c, '03:00', '半夜，推回來');
  subtitle(c, '白天的阿哲', '你為什麼每天晚上都把它推回來？', Math.min(seg(U, 2.7, 2.9), 1 - seg(U, 5.15, 5.35)));
}
function lerp2(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
