// 兩色剪影的共用工具：紙、墨、石頭、可以擺姿勢的人
export const W = 1920, H = 1080, INK = '#33202f', PAPER = '#ede2cf', GOLD = '#e0b36a', SERIF = '"Noto Serif CJK TC",serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => clamp((t - a) / (b - a)), io = x => x * x * (3 - 2 * x), io5 = x => x * x * x * (x * (6 * x - 15) + 10);
const h = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const TB = new Float32Array(65536); for (let i = 0; i < 65536; i++) TB[i] = h(i * .731 + 3);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = io(x - i), g = io(y - j), q = (a, b) => TB[(a & 255) + (b & 255) * 256]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
const rgb = k => [1, 3, 5].map(i => parseInt(k.slice(i, i + 2), 16)), A = rgb(INK), B = rgb(PAPER);
const cv = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

function flecks(w, hh, base, dot, dens, seed) { // 影印機般的斑駁：成片聚集、往下流
  const c = cv(w, hh), q = c.getContext('2d'), im = q.createImageData(w, hh), d = im.data; for (let y = 0, k = 0; y < hh; y++) for (let x = 0; x < w; x++, k += 4) {
    const a = vn(x / 150 + seed, y / 210 + seed) * .62 + vn(x / 52 + seed, y / 96) * .38, b = vn(x / 7.5 + seed, y / 17) * .52 + vn(x / 3.1, y / 6.4 + seed) * .33 + TB[(x * 13 + y * 197) & 65535] * .15, near = clamp((y - 46) / 170), on = b > 1.03 - dens * a * (.35 + .65 * near), z = on ? dot : base; d[k] = z[0]; d[k + 1] = z[1]; d[k + 2] = z[2]; d[k + 3] = dot === A ? (on ? 255 : 0) : 255; } q.putImageData(im, 0, 0); return c; }

// ---------- 材質 ----------
let ROCKD, ROCKL, STARS, GRAIN, FIB, DOTS;
export function setup() {
  if (ROCKD) return; ROCKD = flecks(2100, 1150, A, B, .60, 11); ROCKL = flecks(2100, 1150, B, A, .50, 37);
  STARS = cv(W + 200, H + 200); let c = STARS.getContext('2d'); c.fillStyle = INK; c.fillRect(0, 0, W + 200, H + 200); c.fillStyle = PAPER; for (let i = 0; i < 900; i++) { const x = h(i) * (W + 200), y = h(i + 3000) * (H + 200), band = Math.exp(-(((y - 260 - x * .22) / 190) ** 2)), r = .5 + h(i + 6000) ** 3 * 2.6; if (h(i + 9000) > .28 + band * .72) continue; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  DOTS = cv(12, 12); c = DOTS.getContext('2d'); c.fillStyle = INK; for (const [x, y] of [[3, 3], [9, 9]]) { c.beginPath(); c.arc(x, y, 2.35, 0, 7); c.fill(); }
  GRAIN = cv(W, H); c = GRAIN.getContext('2d'); const n = cv(960, 540), q = n.getContext('2d'), im = q.createImageData(960, 540); for (let i = 0; i < 960 * 540; i++) { const v = 128 + (TB[(i * 7 + (i >> 9) * 31) & 65535] - .5) * 96 + (vn((i % 960) / 5, Math.floor(i / 960) / 5) - .5) * 60; im.data.set([v, v, v, 255], i * 4); } q.putImageData(im, 0, 0); c.drawImage(n, 0, 0, W, H);
  FIB = Array.from({ length: 70 }, (_, i) => [h(i) * W, h(i + 90) * H, 14 + h(i + 180) * 46, h(i + 270) * 6.28, h(i + 360) - .5]);
}
export function paper(c) {
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .42; c.drawImage(GRAIN, 0, 0); c.restore(); c.lineCap = 'round'; for (const [x, y, l, a, k] of FIB) { c.strokeStyle = k > 0 ? 'rgba(90,60,60,.18)' : 'rgba(250,240,220,.12)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + k * 2) * l * .6, y + Math.sin(a + k * 2) * l * .6, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  const g = c.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, H * 1.15); g.addColorStop(0, 'rgba(60,30,30,0)'); g.addColorStop(1, 'rgba(60,30,30,.24)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
export const edge = x => (vn(x / 130 + 9, 3) - .5) * 24 + (vn(x / 23, 8) - .5) * 10 + (vn(x / 6, 5) - .5) * 5;
export function sky(c, night, dx = 0) { if (night) c.drawImage(STARS, -100 + dx, -100); else { c.fillStyle = PAPER; c.fillRect(-300, -300, W + 600, H + 600); } }
export function landPath(c, f, sx = 0, k = 1) { c.beginPath(); c.moveTo(-60, H + 300); for (let x = -60; x <= W + 460; x += 5) c.lineTo(x, f(x) + edge(x + sx) * k); c.lineTo(W + 460, H + 300); c.closePath(); }
export function land(c, f, dark, sx = 0, o = {}) { c.save(); landPath(c, f, sx, o.k ?? 1); c.clip(); c.fillStyle = dark ? INK : PAPER; c.fillRect(-60, -200, W + 520, H + 500); const top = o.top ?? Math.min(f(0), f(W / 2), f(W)); c.globalAlpha = o.tex ?? 1; const im = dark ? ROCKD : ROCKL; c.drawImage(im, -90 - (sx % 90), top - 20); c.drawImage(im, 2010 - (sx % 90), top - 20); c.restore(); }
const BALL = {};
export function ball(r, roll, lx, ly, light) {
  const S = Math.ceil(r * 2 + 8), key = (light ? 'n' : 'd') + S, c = BALL[key] || (BALL[key] = cv(S, S)); if (c.width !== S) { c.width = c.height = S; } const q = c.getContext('2d'), im = q.createImageData(S, S), d = im.data, ca = Math.cos(roll), sa = Math.sin(roll), m = S / 2;
  for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k += 4) {
    const u = (x - m) / r, v = (y - m) / r, dd = u * u + v * v, rough = 1 + (vn(Math.atan2(v * ca - u * sa, u * ca + v * sa) * 9 + 40, 4) - .5) * .035; if (dd > rough) continue; const z = Math.sqrt(Math.max(0, 1 - dd)), pu = (u * ca + v * sa), pv = (v * ca - u * sa), w = 1 + (1 - z) * .55;
    const n = vn(pu * w * 3.1 + 20, pv * w * 3.1 + 20) * .42 + vn(pu * w * 9 + 7, pv * w * 9) * .30 + vn(pu * w * 27, pv * w * 27 + 5) * .28, g = TB[(((x / opt.hq | 0) * 13 + (y / opt.hq | 0) * 197) + Math.floor(roll * 40) * 7) & 65535] - .5, L = u * lx + v * ly + z * .28;
    let paper = light ? L * .70 + (n - .5) * 1.9 + g * .18 > -.42 : L * 1.05 + (n - .5) * 1.75 + g * .22 > .40; if (dd > .955 * rough) paper = light; const e = paper ? B : A; d[k] = e[0]; d[k + 1] = e[1]; d[k + 2] = e[2]; d[k + 3] = 255;
  } q.putImageData(im, 0, 0); return c;
}


export function stone(c, x, y, r, roll, light, a = -2.5) { const R = Math.min(r, 230) * opt.hq, b = ball(R, roll, Math.cos(a), Math.sin(a), light), k = r / R; c.drawImage(b, x - b.width / 2 * k, y - b.height / 2 * k, b.width * k, b.height * k); }

// ---------- 人：角度用度數，0 向右、90 向下、-90 向上；預設面向右 ----------
const ik = (a, b, l1, l2, s) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), (l1 + l2) * .999), t = Math.atan2(dy, dx), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); return [a[0] + Math.cos(t + s * k) * l1, a[1] + Math.sin(t + s * k) * l1]; };
function bone(c, a, b, w0, wm, w1, m = .35) { c.beginPath(); const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, n = [-y / l, x / l], M = [a[0] + x * m, a[1] + y * m]; c.moveTo(a[0] + n[0] * w0, a[1] + n[1] * w0); c.quadraticCurveTo(M[0] + n[0] * wm * 1.25, M[1] + n[1] * wm * 1.25, b[0] + n[0] * w1, b[1] + n[1] * w1); c.lineTo(b[0] - n[0] * w1, b[1] - n[1] * w1); c.quadraticCurveTo(M[0] - n[0] * wm * 1.05, M[1] - n[1] * wm * 1.05, a[0] - n[0] * w0, a[1] - n[1] * w0); c.closePath(); c.fill(); for (const [p, r] of [[a, w0], [b, w1]]) { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); } }

const D2 = Math.PI / 180, go = (p, a, l) => [p[0] + Math.cos(a * D2) * l, p[1] + Math.sin(a * D2) * l];
export const mix = (a, b, t) => typeof a === 'number' ? lerp(a, b ?? a, t) : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => (a[k] ?? b[k]) != null).map(k => [k, mix(a[k] ?? b[k], b[k] ?? a[k], t)]));
export function joints(p) { // sp 脊椎、hd 頭、cv 駝背、l 兩腿、a 兩臂、f 兩腳掌；y 沒給就讓最低的腳踩在地上
  const low = Math.max(...p.l.map(([a, b]) => Math.sin(a * D2) * 58 + Math.sin(b * D2) * 57)), hip = [p.x || 0, p.y ?? -11 - low], sh = go(hip, p.sp, 76), kn = p.l.map((l, i) => go([hip[0] + (i ? 4 : -4), hip[1] + 2], l[0], 58)), an = p.l.map((l, i) => go(kn[i], l[1], 57)), el = p.a.map(v => go(sh, v[0], 37)), hn = p.a.map((v, i) => go(el[i], v[1], 36));
  return { hip, sh, kn, an, el, hn, sp: p.sp, hd: p.hd, cv: p.cv ?? 5, f: p.f || [0, 0] };
}
const BX = 420, OY = 270; let WORK;
function paint(J, col, seed, Z, tex) {
  const S = Math.round(BX * Z); if (!WORK || WORK.width !== S) WORK = cv(S, S); const q = WORK.getContext('2d', { willReadFrequently: true }), ox = J.hip[0] - BX / 2;
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, S, S); q.setTransform(Z, 0, 0, Z, -ox * Z, OY * Z - 0); q.translate(0, 0); q.fillStyle = '#000';
  const blob = (p, a, b, r = 0) => { q.beginPath(); q.ellipse(p[0], p[1], a, b, r, 0, 7); q.fill(); }, { hip, sh, kn, an, el, hn } = J, sa = J.sp * D2, nx = Math.sin(sa), ny = -Math.cos(sa), sp = t => [lerp(hip[0], sh[0], t) + nx * Math.sin(t * Math.PI) * J.cv, lerp(hip[1], sh[1], t) + ny * Math.sin(t * Math.PI) * J.cv];
  for (const i of [1, 0]) {
    const H0 = [hip[0] + (i ? 4 : -4), hip[1] + 2], ka = Math.atan2(kn[i][1] - H0[1], kn[i][0] - H0[0]), s = Math.atan2(an[i][1] - kn[i][1], an[i][0] - kn[i][0]); bone(q, H0, kn[i], 15.5, 16.5, 9, .34); blob([lerp(H0[0], kn[i][0], .4) + Math.sin(ka) * 3, lerp(H0[1], kn[i][1], .4) - Math.cos(ka) * 3], 21, 9.5, ka); blob(kn[i], 8.8, 8.2); bone(q, kn[i], an[i], 8, 9.4, 4.7, .3); blob([lerp(kn[i][0], an[i][0], .3) - Math.sin(s) * 4.2, lerp(kn[i][1], an[i][1], .3) + Math.cos(s) * 4.2], 15, 6, s);
    const fa = J.f[i] * D2, u = [Math.cos(fa), Math.sin(fa)], w = [-u[1], u[0]], at = (x, y) => [an[i][0] + u[0] * x + w[0] * y, an[i][1] + u[1] * x + w[1] * y]; bone(q, at(-6, 5), at(16, 7), 5, 5.2, 3.8, .5); bone(q, at(16, 7), at(25, 8), 3.8, 3.4, 2.4, .5);
  }
  blob([hip[0] - 5 * -ny - 0, hip[1] + 3], 16, 14.5, .4); bone(q, hip, sp(.45), 14, 12.4, 12.6, .5); const rb = sp(.68); blob(rb, 27, 16.5, sa); blob([rb[0] + nx * 6, rb[1] + ny * 6], 21, 12, sa + .1); blob(sh, 13, 12.5);
  const na = J.hd * D2, nk = [sh[0] + Math.cos(na) * 16, sh[1] + Math.sin(na) * 16], hd = [nk[0] + Math.cos(na) * 11, nk[1] + Math.sin(na) * 11], fa = na + 1.18; bone(q, [sh[0] - 1, sh[1] - 2], nk, 9.5, 7.6, 6.6, .5); blob(hd, 14.2, 12.2, na + .12); blob([hd[0] + Math.cos(fa) * 6.5, hd[1] + Math.sin(fa) * 6.5], 8.6, 7, fa); blob([hd[0] + Math.cos(fa - .42) * 12.6, hd[1] + Math.sin(fa - .42) * 12.6], 2.7, 2.2, fa); blob([hd[0] - Math.cos(fa) * 3 + Math.cos(na) * 3, hd[1] - Math.sin(fa) * 3 + Math.sin(na) * 3], 13.4, 11.4, na);
  for (const i of [1, 0]) { blob(sh, 11.5, 10.8); bone(q, sh, el[i], 9.2, 10.2, 6.2, .42); bone(q, el[i], hn[i], 6.4, 7.6, 4.1, .26); const ha = J.ha?.[i] ?? Math.atan2(hn[i][1] - el[i][1], hn[i][0] - el[i][0]); q.save(); q.translate(hn[i][0], hn[i][1]); q.rotate(ha + Math.PI / 2); q.beginPath(); q.ellipse(0, -4, 4.4, 8.6, 0, 0, 7); q.fill(); q.beginPath(); q.ellipse(.6, -13, 2.5, 5.4, 0, 0, 7); q.fill(); q.beginPath(); q.ellipse(4.4, -6, 1.7, 4.4, .55, 0, 7); q.fill(); q.restore(); }
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.filter = `blur(${1.9 * Z}px)`; q.drawImage(WORK, 0, 0); q.filter = 'none'; q.globalCompositeOperation = 'source-over';
  const im = q.getImageData(0, 0, S, S), d = im.data, K = rgb(col); for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k += 4) { const v = d[k + 3]; if (!v) continue; const t = 128 + (vn(x / 5 / opt.hq + seed, y / 5 / opt.hq) - .5) * 58; d[k] = K[0]; d[k + 1] = K[1]; d[k + 2] = K[2]; d[k + 3] = clamp((v - t) / 26 + .5) * 255; } q.putImageData(im, 0, 0);
  if (tex) { q.globalCompositeOperation = 'source-in'; q.fillStyle = q.createPattern(DOTS, 'repeat'); q.fillRect(0, 0, S, S); q.globalCompositeOperation = 'source-over'; } return WORK;
}
const KEEP = {};
export function man(c, x, y, K, pose, o = {}) { // key 有給就只畫一次，之後重複使用
  const J = pose.hip ? pose : joints(pose), Z = (o.Z ?? Math.min(3, Math.max(1.5, 1.9 * K))) * opt.hq, col = o.col || INK; let im = o.key && KEEP[o.key + col]; if (!im) { im = paint(J, col, o.seed ?? 0, Z, o.tex); if (o.key) { const k = cv(im.width, im.height); k.getContext('2d').drawImage(im, 0, 0); im = KEEP[o.key + col] = k; } }
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(K * (o.flip ? -1 : 1), K * (o.sy ?? 1)); if (o.skew) c.transform(1, 0, o.skew, 1, 0, 0); if (o.a != null) c.globalAlpha = o.a; c.drawImage(im, J.hip[0] - BX / 2, -OY, BX, BX); c.restore(); return J;
}
// 推石頭：手貼著石頭，腳踩著地往前走
export function push(x, u, grip, strain) {
  const L = 158, bob = Math.sin(u * 12.566), hip = [x - 8, -97 + strain * 7 + bob * 2.5], ang = -45.8 + strain * 6.3, sh = go(hip, ang, 76), kn = [], an = [], f = [];
  for (const k of [0, 1]) { const p = u + k * .5, n = Math.floor(p), r = p - n, w = .62, P = j => (j - k * .5) * L - u * L + 12 + x; let F; if (r < w) F = [P(n), 0, r / w, 0]; else { const e = io((r - w) / (1 - w)); F = [lerp(P(n), P(n + 1), e), -Math.sin(e * Math.PI) * 26, 1 - e, 1]; } const lift = F[3] ? 1 - F[2] * .2 : clamp((F[2] - .55) / .45); an[k] = [F[0] - 4 + lift * 5, F[1] - 11 - lift * 11]; kn[k] = ik([hip[0] + (k ? 4 : -4), hip[1] + 2], an[k], 58, 57, -1); f[k] = lift * 46; }
  const el = [], hn = grip; for (const i of [0, 1]) { const l = Math.max(36, Math.hypot(grip[i][0] - sh[0], grip[i][1] - sh[1]) / 1.93); el[i] = ik(sh, grip[i], l, l, 1); } return { hip, sh, kn, an, el, hn, sp: ang, hd: ang + 17 + strain * 24, cv: 5, f, ha: [-1.25, -1.25] };
}
export function pushing(c, x, y, r, slope, u, eff, light, K = 1.2) { // (x,y) 是石頭底下的地面點；石頭在右上，人往右推
  c.save(); c.translate(x, y); c.rotate(slope); const hc = r + 0, con = g => -Math.sqrt(Math.max(0, r * r - (g - hc) ** 2)) - 3, g1 = Math.min(lerp(163, 150, eff) * K, r * 1.5), g2 = g1 - 29 * K, hx = Math.min(con(g1), con(g2)) / K - 116 - eff * 3; c.translate(0, 8); c.scale(K, K); man(c, 0, 0, 1, push(hx, u / K, [[con(g1) / K, -(g1 + 8) / K], [con(g2) / K, -(g2 + 8) / K]], eff), { col: light ? PAPER : INK, seed: Math.floor(u * 9) * 31, Z: 1.9 * Math.min(1.5, K * 1.1) }); c.restore();
}
export const walk = (ph, a = 1) => { const L = q => { const s = Math.sin(q), t = 90 - 23 * a * s; return [t, t + 7 + 42 * a * Math.max(0, Math.cos(q + .35))]; }; return { sp: -87, hd: -78, cv: 6, l: [L(ph), L(ph + Math.PI)], a: [[90 + 19 * a * Math.sin(ph), 74 + 19 * a * Math.sin(ph)], [90 - 19 * a * Math.sin(ph), 74 - 19 * a * Math.sin(ph)]], f: [Math.max(0, Math.cos(ph + .6)) * 26 * a, Math.max(0, -Math.cos(ph + .6)) * 26 * a] }; };
export const run = ph => { const L = q => { const t = 80 - 46 * Math.sin(q); return [t, t + 22 + 84 * Math.max(0, Math.cos(q + .3))]; }; return { sp: -74, hd: -66, cv: 4, l: [L(ph), L(ph + Math.PI)], a: [[94 + 48 * Math.sin(ph), 8 + 48 * Math.sin(ph)], [94 - 48 * Math.sin(ph), 8 - 48 * Math.sin(ph)]], f: [Math.max(0, Math.cos(ph)) * 50, Math.max(0, -Math.cos(ph)) * 50] }; };
export const POSE = {
  stand: { sp: -90, hd: -84, cv: 5, l: [[86, 92], [94, 96]], a: [[94, 84], [98, 88]], f: [0, 0] },
  sit: { sp: -86, hd: -78, cv: 7, l: [[4, 88], [-1, 92]], a: [[58, 8], [64, 14]], f: [0, 0] },
  doze: { sp: -72, hd: -30, cv: 15, l: [[4, 88], [-1, 92]], a: [[62, 14], [68, 20]], f: [0, 0] },
  desk: { sp: -26, hd: 6, cv: 20, l: [[4, 88], [-1, 92]], a: [[14, -6], [22, 4]], f: [0, 0] },
  ground: { y: -14, sp: -76, hd: -62, cv: 13, l: [[-46, 76], [-53, 84]], a: [[44, 4], [50, 12]], f: [0, 0] },
  lean: { y: -14, sp: -110, hd: -96, cv: 6, l: [[-40, 66], [-8, 18]], a: [[74, 26], [82, 40]], f: [0, -40] },
  lie: { y: -15, sp: -180, hd: -174, cv: 1, l: [[-38, 58], [2, 3]], a: [[-64, -84], [-12, 6]], f: [0, -62] },
  asleep: { y: -15, sp: -180, hd: -182, cv: 1, l: [[-6, 8], [3, 3]], a: [[-8, 10], [8, 4]], f: [-52, -62] },
  crouch: { sp: -50, hd: -28, cv: 15, l: [[-16, 122], [24, 142]], a: [[60, 14], [78, 52]], f: [0, 18] },
  hold: { sp: -66, hd: -22, cv: 17, l: [[72, 106], [80, 112]], a: [[2, -146], [12, -138]], f: [0, 0] },
  edge: { sp: -62, hd: -24, cv: 17, l: [[6, 94], [1, 88]], a: [[70, 40], [76, 48]], f: [0, 0] },
  kneel: { sp: -34, hd: 8, cv: 12, l: [[-10, 96], [58, 174]], a: [[56, 50], [104, 72]], f: [0, 70] },
  look: { sp: -92, hd: -60, cv: 5, l: [[85, 92], [95, 96]], a: [[96, 90], [100, 94]], f: [0, 0] },
  phone: { sp: -88, hd: -64, cv: 8, l: [[86, 92], [94, 96]], a: [[62, -28], [96, 90]], f: [0, 0] } };

// ---------- 字 ----------
export function carve(c, str, x, y, size, col, a, rot = 0, gap = 1.05, back) { if (a <= 0) return; c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a; c.font = `900 ${size}px ${SERIF}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = col; let px = 0; if (back) { c.strokeStyle = back; c.lineWidth = 26; c.lineJoin = 'round'; let z = 0; for (const ch of str) { c.strokeText(ch, z, 0); z += c.measureText(ch).width * gap; } } [...str].forEach((ch, i) => { c.fillText(ch, px, (h(i + str.length) - .5) * 2.4); px += c.measureText(ch).width * gap; }); c.restore(); }
export const opt = { sub: true, hq: 1 }; // 繪本用：sub 關掉字幕，hq 把人和石頭畫得更細
export function say(c, who, text, a, dark = true, plate = false) { // 對白字幕；plate 是橫跨深淺兩色時墊的底
  if (a <= 0 || !opt.sub) return; c.save(); c.globalAlpha = a; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `900 50px ${SERIF}`; const w = c.measureText(text).width, g = who ? who.length * 34 + 60 : 0; let x = (W - w - g) / 2; const y = 978, f = dark ? PAPER : INK, b = dark ? INK : PAPER; if (plate) { c.fillStyle = b; c.beginPath(); c.roundRect(x - 30, y - 46, w + g + 60, 92, 5); c.fill(); }
  if (who) { c.fillStyle = f; c.beginPath(); c.roundRect(x, y - 27, g - 26, 54, 4); c.fill(); c.font = `900 32px ${SERIF}`; c.textAlign = 'center'; c.fillStyle = b; c.fillText(who, x + (g - 26) / 2, y); x += g; } c.textAlign = 'left'; c.font = `900 50px ${SERIF}`; c.strokeStyle = b; c.lineWidth = 13; c.strokeText(text, x, y); c.fillStyle = f; c.fillText(text, x, y); c.restore();
}
export const on = (t, a, b, f = .35) => Math.min(seg(t, a, a + f), 1 - seg(t, b - f, b));
export function halo(c, x, y, r, a = .5) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(224,179,106,${a})`); g.addColorStop(.4, `rgba(224,179,106,${a * .4})`); g.addColorStop(1, 'rgba(224,179,106,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
export function disc(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 90; i++) { const a = i * .0698, q = r * (1 + (vn(i / 3, 7) - .5) * .02); i ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
export const tex = () => ({ ROCKD, ROCKL, STARS });
export const back = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
export { clamp, lerp, seg, io, io5, h, vn, cv, go, ik };
