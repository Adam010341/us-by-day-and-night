// 兩色剪影：一條斜線分開淺色和深色。整張圖轉 180 度，白天就變成半夜。
export const duration = 15.5;
const W = 1920, H = 1080, INK = '#33202f', PAPER = '#ede2cf', GOLD = '#e0bf86', SERIF = '"Noto Serif CJK TC",serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => clamp((t - a) / (b - a)), io = x => x * x * (3 - 2 * x), io5 = x => x * x * x * (x * (6 * x - 15) + 10);
const h = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const TB = new Float32Array(65536); for (let i = 0; i < 65536; i++) TB[i] = h(i * .731 + 3);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = io(x - i), g = io(y - j), q = (a, b) => TB[(a & 255) + (b & 255) * 256]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
const rgb = k => [1, 3, 5].map(i => parseInt(k.slice(i, i + 2), 16)), A = rgb(INK), B = rgb(PAPER);
const cv = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

let ROCKD, ROCKL, GRAIN, FIB;
function flecks(w, hh, base, dot, dens, seed) { // 影印機般的斑駁：成片聚集、往下流
  const c = cv(w, hh), q = c.getContext('2d'), im = q.createImageData(w, hh), d = im.data; for (let y = 0, k = 0; y < hh; y++) for (let x = 0; x < w; x++, k += 4) {
    const a = vn(x / 150 + seed, y / 210 + seed) * .62 + vn(x / 52 + seed, y / 96) * .38, b = vn(x / 7.5 + seed, y / 17) * .52 + vn(x / 3.1, y / 6.4 + seed) * .33 + TB[(x * 13 + y * 197) & 65535] * .15, near = clamp((y - 46) / 170), on = b > 1.03 - dens * a * (.35 + .65 * near), z = on ? dot : base; d[k] = z[0]; d[k + 1] = z[1]; d[k + 2] = z[2]; d[k + 3] = dot === A ? (on ? 255 : 0) : 255; } q.putImageData(im, 0, 0); return c; }
function setup() {
  ROCKD = flecks(2300, 1250, A, B, .62, 11); ROCKL = flecks(2300, 1250, B, A, .56, 37);
  GRAIN = cv(W, H); let c = GRAIN.getContext('2d'); const n = cv(960, 540), q = n.getContext('2d'), im = q.createImageData(960, 540); for (let i = 0; i < 960 * 540; i++) { const v = 128 + (TB[(i * 7 + (i >> 9) * 31) & 65535] - .5) * 96 + (vn((i % 960) / 5, Math.floor(i / 960) / 5) - .5) * 60; im.data.set([v, v, v, 255], i * 4); } q.putImageData(im, 0, 0); c.drawImage(n, 0, 0, W, H);
  FIB = Array.from({ length: 70 }, (_, i) => [h(i) * W, h(i + 90) * H, 14 + h(i + 180) * 46, h(i + 270) * 6.28, h(i + 360) - .5]);
}
const edge = x => (vn(x / 130 + 9, 3) - .5) * 26 + (vn(x / 23, 8) - .5) * 11 + (vn(x / 6, 5) - .5) * 5;
function sideClip(c, x0, x1, s) { c.beginPath(); c.moveTo(x0, s * 2600); for (let x = x0; x <= x1; x += 5) c.lineTo(x, edge(x)); c.lineTo(x1, s * 2600); c.closePath(); }

// ---------- 石頭／月亮：每一格重新算光，滾動時斑點跟著轉 ----------
const BALL = {};
function ball(r, roll, lx, ly, light) {
  const S = Math.ceil(r * 2 + 8), key = light ? 1 : 0, c = BALL[key] || (BALL[key] = cv(S, S)); if (c.width !== S) { c.width = c.height = S; } const q = c.getContext('2d'), im = q.createImageData(S, S), d = im.data, ca = Math.cos(roll), sa = Math.sin(roll), m = S / 2;
  for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k += 4) {
    const u = (x - m) / r, v = (y - m) / r, dd = u * u + v * v, rough = 1 + (vn(Math.atan2(v * ca - u * sa, u * ca + v * sa) * 9 + 40, 4) - .5) * .035; if (dd > rough) continue; const z = Math.sqrt(Math.max(0, 1 - dd)), pu = (u * ca + v * sa), pv = (v * ca - u * sa), w = 1 + (1 - z) * .55;
    const n = vn(pu * w * 3.1 + 20, pv * w * 3.1 + 20) * .42 + vn(pu * w * 9 + 7, pv * w * 9) * .30 + vn(pu * w * 27, pv * w * 27 + 5) * .28, g = TB[((x * 13 + y * 197) + Math.floor(roll * 40) * 7) & 65535] - .5, L = u * lx + v * ly + z * .28;
    let paper = light ? L * .70 + (n - .5) * 1.9 + g * .18 > -.42 : L * 1.05 + (n - .5) * 1.75 + g * .22 > .40; if (dd > .955 * rough) paper = light; const e = paper ? B : A; d[k] = e[0]; d[k + 1] = e[1]; d[k + 2] = e[2]; d[k + 3] = 255;
  } q.putImageData(im, 0, 0); return c;
}

// ---------- 人：只有輪廓。站在 y=0，往 +x 推 ----------
const ik = (a, b, l1, l2, s) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), (l1 + l2) * .999), t = Math.atan2(dy, dx), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); return [a[0] + Math.cos(t + s * k) * l1, a[1] + Math.sin(t + s * k) * l1]; };
function bone(c, a, b, w0, wm, w1, m = .35) { c.beginPath(); const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, n = [-y / l, x / l], M = [a[0] + x * m, a[1] + y * m]; c.moveTo(a[0] + n[0] * w0, a[1] + n[1] * w0); c.quadraticCurveTo(M[0] + n[0] * wm * 1.25, M[1] + n[1] * wm * 1.25, b[0] + n[0] * w1, b[1] + n[1] * w1); c.lineTo(b[0] - n[0] * w1, b[1] - n[1] * w1); c.quadraticCurveTo(M[0] - n[0] * wm * 1.05, M[1] - n[1] * wm * 1.05, a[0] - n[0] * w0, a[1] - n[1] * w0); c.closePath(); c.fill(); for (const [p, r] of [[a, w0], [b, w1]]) { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); } }
let BODY;
// 先把骨骼和肌肉畫成一團，模糊後再切一刀，關節會自然連起來，邊緣像油墨
function man(c, o) {
  const { x, u, grip, strain = 0, col, dir = 1 } = o, L = 158, Z = 2.4, BW = 330, BH = 270, q0 = BODY || (BODY = cv(BW * Z, BH * Z)), q = q0.getContext('2d', { willReadFrequently: true }), ox = x - 150;
  const bob = Math.sin(u * 12.566), hip = [x - 8, -97 + strain * 7 + bob * 2.5], ang = -.80 + strain * .11, sh = [hip[0] + Math.cos(ang) * 76, hip[1] + Math.sin(ang) * 76], sp = t => [lerp(hip[0], sh[0], t) - Math.sin(t * Math.PI) * 5, lerp(hip[1], sh[1], t) - Math.sin(t * Math.PI) * 5];
  q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, BW * Z, BH * Z); q.setTransform(Z, 0, 0, Z, -ox * Z, (BH - 26) * Z); q.fillStyle = '#000';
  const blob = (p, a, b, r = 0) => { q.beginPath(); q.ellipse(p[0], p[1], a, b, r, 0, 7); q.fill(); };
  const foot = k => { const p = u + k * .5, n = Math.floor(p), f = p - n, w = .62, P = j => (j - k * .5) * L - u * L + 12 + x; if (f < w) return [P(n), 0, 0, f / w]; const e = io((f - w) / (1 - w)); return [lerp(P(n), P(n + 1), e), -Math.sin(e * Math.PI) * 26, Math.sin(e * Math.PI), 1 - e]; };
  for (const k of [1, 0]) {
    const f = foot(k), lift = f[2] > 0 ? 1 - f[3] * .2 : clamp((f[3] - .55) / .45), H0 = [hip[0] + (k ? 4 : -4), hip[1] + 3], an = [f[0] - 4 + lift * 5, f[1] - 9 - lift * 13], kn = ik(H0, an, 58, 57, -1);
    bone(q, H0, kn, 15.5, 16.5, 9, .34); const ka = Math.atan2(kn[1] - H0[1], kn[0] - H0[0]); blob([lerp(H0[0], kn[0], .4) + Math.sin(ka) * 3, lerp(H0[1], kn[1], .4) - Math.cos(ka) * 3], 21, 9.5, ka); blob(kn, 8.8, 8.2);
    bone(q, kn, an, 8, 9.4, 4.7, .3); const sa = Math.atan2(an[1] - kn[1], an[0] - kn[0]); blob([lerp(kn[0], an[0], .3) - Math.sin(sa) * -4.2, lerp(kn[1], an[1], .3) + Math.cos(sa) * 4.2], 15, 6, sa);
    const ta = lift * .95, heel = [an[0] - 6, an[1] + 5], ball = [an[0] + Math.cos(ta) * 17, an[1] + 7 + Math.sin(ta) * 13 - lift * 3], toe = [ball[0] + 9, Math.min(f[1] - 2.5, ball[1] + 3)]; bone(q, heel, ball, 5, 5.2, 3.8, .5); bone(q, ball, toe, 3.8, 3.4, 2.4, .5);
  }
  blob([hip[0] - 5, hip[1] + 3], 16, 14.5, .4); bone(q, hip, sp(.45), 14, 12.4, 12.6, .5); const rb = sp(.68); blob(rb, 27, 16.5, ang); blob([rb[0] - 5, rb[1] - 5], 21, 12, ang + .1); blob(sh, 13, 12.5);
  const na = ang + .30 + strain * .42, nk = [sh[0] + Math.cos(na) * 16, sh[1] + Math.sin(na) * 16], hd = [nk[0] + Math.cos(na) * 11 + 1, nk[1] + Math.sin(na) * 11]; bone(q, [sh[0] - 2, sh[1] - 4], nk, 9.5, 7.6, 6.6, .5); blob(hd, 14.2, 12.2, na + .12); const fa = na + 1.18; blob([hd[0] + Math.cos(fa) * 6.5, hd[1] + Math.sin(fa) * 6.5], 8.6, 7, fa); blob([hd[0] + Math.cos(fa - .42) * 12.6, hd[1] + Math.sin(fa - .42) * 12.6], 2.7, 2.2, fa); blob([hd[0] - Math.cos(fa) * 3 + Math.cos(na) * 3, hd[1] - Math.sin(fa) * 3 + Math.sin(na) * 3], 13.4, 11.4, na);
  for (const [i, p] of [[1, grip[1]], [0, grip[0]]]) { const S0 = [sh[0] + (i ? -1 : 3), sh[1] + (i ? 3 : -1)], d = Math.hypot(p[0] - S0[0], p[1] - S0[1]), l = Math.max(36, d / 1.93), e = ik(S0, p, l, l, i ? 1 : 1); blob(S0, 11.5, 10.8); bone(q, S0, e, 9.2, 10.2, 6.2, .42); bone(q, e, p, 6.4, 7.6, 4.1, .26); q.save(); q.translate(p[0], p[1]); q.rotate(-.30); q.beginPath(); q.ellipse(1, -3, 4.2, 8.6, 0, 0, 7); q.fill(); for (let j = 0; j < 3; j++) { q.beginPath(); q.ellipse(2.6 + j * .5, -12 - j * 1.4 + j * j, 1.7, 5, .12 * (j - 1), 0, 7); q.fill(); } q.restore(); }
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.filter = `blur(${1.9 * Z}px)`; q.drawImage(q0, 0, 0); q.filter = 'none'; q.globalCompositeOperation = 'source-over';
  const w = BW * Z | 0, hh = BH * Z | 0, im = q.getImageData(0, 0, w, hh), d = im.data, K = col === INK ? A : B, sd = Math.floor(u * 9) * 31; for (let y = 0, k = 0; y < hh; y++) for (let X = 0; X < w; X++, k += 4) { const v = d[k + 3]; if (!v) continue; const t = 128 + (vn(X / 5 + sd, y / 5) - .5) * 58; d[k] = K[0]; d[k + 1] = K[1]; d[k + 2] = K[2]; d[k + 3] = clamp((v - t) / 26 + .5) * 255; } q.putImageData(im, 0, 0);
  c.drawImage(q0, ox, -(BH - 26), BW, BH);
}

const R = 205, SLOPE = -.47;
// 石頭在線上的位置 X、石頭中心離線的高度 n（正值在白天那一側）、整張圖的角度
function state(t) {
  const push = (a, b) => { const e = seg(t, a, b) * (b - a), w = 1.32; return (e + Math.sin(e * 6.2832 / w * 1) * -.10) * 92; };
  const d = push(0, 4.6), nn = push(7.2, 11.2); const g1 = io5(seg(t, 4.5, 7.3)), g2 = io5(seg(t, 11.0, 13.4));
  return { X: d - nn, d, nn, G: SLOPE + Math.PI * (g1 + g2), n: lerp(lerp(R, -R, io(seg(t, 5.0, 6.8))), 0, io(seg(t, 11.4, 13.2))), z: lerp(1, .86, io(seg(t, 11.2, 13.6))), dayUp: 1 - io(seg(t, 4.7, 5.7)) + io(seg(t, 11.9, 13.1)), nightUp: io(seg(t, 6.0, 7.1)), stuck: seg(t, 13.0, 13.5) };
}
function side(c, S, dir, o) { // dir=1 白天（線的上方），-1 半夜（上下顛倒）
  const hc = dir * S.n, up = o.up; if (up <= 0) return; const jit = S.stuck * Math.sin(o.t * 31 + dir) * 1.6, cx = dir * S.X + jit, con = y => cx - Math.sqrt(Math.max(0, R * R - (y - hc) ** 2)) - 3; // 換到各自的座標：永遠往右推
  c.save(); if (dir < 0) c.rotate(Math.PI); c.translate(0, (1 - up) * 270 + 9); const K = 1.2, g1 = lerp(163, 150, o.eff) * K, g2 = lerp(134, 122, o.eff) * K, hx = Math.min(con(g1), con(g2)) / K - 116 - o.eff * 3; c.scale(K, K); man(c, { x: hx, u: o.u / K, grip: [[con(g1) / K, -(g1 + 9) / K], [con(g2) / K, -(g2 + 9) / K]], strain: o.eff, col: o.col, g: x => clamp(dir * edge(dir * x), -9, 9) }); c.restore();
}
function words(c, S, dir, str, a, x, y, size, col) { if (a <= 0) return; c.save(); if (dir < 0) c.rotate(Math.PI); c.globalAlpha = a; c.font = `900 ${size}px ${SERIF}`; c.textBaseline = 'middle'; c.fillStyle = col; let px = x; [...str].forEach((ch, i) => { const e = clamp(a * 1.6 * 1 - i * .02); c.globalAlpha = a * e; c.fillText(ch, px, y + (h(i + str.length) - .5) * 2.4); px += c.measureText(ch).width * 1.05; }); c.restore(); }

export function draw(c, time) {
  if (!ROCKD) setup(); const t = Math.floor(time * 12) / 12, S = state(time), Q = state(t), cam = S.X, night = (1 - Math.cos(S.G - SLOPE)) / 2;
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2 + 26); c.rotate(S.G); c.scale(S.z, S.z); c.translate(-cam, 0);
  const x0 = cam - 1500, x1 = cam + 1500;
  // 深色那一半：白天是山，半夜是天空
  c.save(); sideClip(c, x0, x1, 1); c.clip(); c.fillStyle = INK; c.fillRect(x0, -80, 3000, 2700); c.drawImage(ROCKD, -1500, -30, 3300, 1794); if (S.nightUp > 0) { const b = ball(R, -Q.X / R, Math.cos(-S.G - 2.5), Math.sin(-S.G - 2.5), true); c.drawImage(b, S.X - b.width / 2, -S.n - b.height / 2); } else { const b = ball(R, -Q.X / R, Math.cos(-S.G - 2.5), Math.sin(-S.G - 2.5), true); c.drawImage(b, S.X - b.width / 2, -S.n - b.height / 2); }
  const beat = (e, w = 1.32) => Math.max(0, Math.sin(e * 6.2832 / w)); side(c, S, -1, { up: S.nightUp, t, u: Q.nn / 150 + .2, eff: Math.max(beat(t - 7.2) * (1 - S.stuck), S.stuck * .8), col: PAPER }); c.restore();
  // 淺色那一半：白天是天空，半夜是山
  c.save(); sideClip(c, x0, x1, -1); c.clip(); if (night > .02) { c.globalAlpha = io(clamp(night * 1.3 - .15)); c.save(); c.scale(1, -1); c.drawImage(ROCKL, -1500, -30, 3300, 1794); c.restore(); c.globalAlpha = 1; }
  const b2 = ball(R, Q.X / R, Math.cos(-S.G - 2.5), Math.sin(-S.G - 2.5), false); c.drawImage(b2, S.X - b2.width / 2, -S.n - b2.height / 2); side(c, S, 1, { up: S.dayUp, t, u: Q.d / 150, eff: Math.max(beat(t) * (1 - S.stuck), S.stuck * .8), col: INK }); c.restore();
  // 沿著斜坡的字
  words(c, S, 1, '每天早上，我把它推上去。', io(seg(time, .7, 1.7)) * (1 - seg(time, 4.3, 4.9)), cam - 60, 92, 58, GOLD); words(c, S, -1, '每天半夜，我也把它推上去。', io(seg(time, 7.5, 8.5)) * (1 - seg(time, 10.8, 11.4)), -cam - 60, 92, 58, INK); words(c, S, 1, '原來是同一顆石頭。', io(seg(time, 13.3, 14.2)), cam + 392, 98, 60, GOLD);
  c.restore();
  // 紙
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .42; c.drawImage(GRAIN, 0, 0); c.restore(); c.lineCap = 'round'; for (const [x, y, l, a, k] of FIB) { c.strokeStyle = k > 0 ? 'rgba(90,60,60,.20)' : 'rgba(250,240,220,.13)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + k * 2) * l * .6, y + Math.sin(a + k * 2) * l * .6, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  const vg = c.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, H * 1.15); vg.addColorStop(0, 'rgba(60,30,30,0)'); vg.addColorStop(1, 'rgba(60,30,30,.26)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
}
