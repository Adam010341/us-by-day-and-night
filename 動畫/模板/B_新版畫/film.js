// 新版畫（木版畫）風格：漸層刷色、平塗、細墨線、紙纖維、色版微微錯位
export const duration = 8;
const W = 1920, H = 1080, INK = '#2b2531', SERIF = '"Noto Serif CJK TC",serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => clamp((t - a) / (b - a)), io = x => x * x * (3 - 2 * x), out = x => 1 - (1 - x) ** 3;
const rng = s => () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const vg = (c, y0, y1, st) => { const g = c.createLinearGradient(0, y0, 0, y1); st.forEach(([o, k]) => g.addColorStop(o, k)); return g; };
function curve(c, p, close = true) { const n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.beginPath(); if (close) { c.moveTo(...m(p[n - 1], p[0])); for (let i = 0; i < n; i++) c.quadraticCurveTo(...p[i], ...m(p[i], p[(i + 1) % n])); c.closePath(); } else { c.moveTo(...p[0]); for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(...p[i], ...(i === n - 2 ? p[n - 1] : m(p[i], p[i + 1]))); } }
// 色版比墨線偏一點點，這是木版畫的手感
function print(c, path, fill, lw = 2.6, ink = INK) { c.save(); c.translate(2.2, 1.6); path(); c.fillStyle = fill; c.fill(); c.restore(); if (lw) { path(); c.strokeStyle = ink; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }

// ---------- 植物 ----------
function blade(c, x, y, len, bend, w, col, t, k = 0) {
  const s = Math.sin(t * 1.1 + k) * len * .035, tx = x + bend + s * 2, ty = y - len, mx = x + bend * .18 + s * .6, my = y - len * .62;
  print(c, () => { c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(mx - w * .62, my, tx, ty); c.quadraticCurveTo(mx + w * .62, my + 8, x + w / 2, y); c.closePath(); }, col, 1.8, 'rgba(30,40,38,.75)');
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my + 4, tx, ty); c.strokeStyle = 'rgba(240,236,190,.35)'; c.lineWidth = 1.6; c.stroke();
}
function primrose(c, x, y, s, open, rot = 0) { // 月見草：晚上開
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  if (open < .12) print(c, () => curve(c, [[-9, 4], [-7, -30], [0, -46], [7, -30], [9, 4]]), '#e9d574', 1.8);
  else { for (const a of [2.36, .79, -2.36, -.79]) { c.save(); c.rotate(a); const L = lerp(24, 46, open), B = lerp(8, 31, open); print(c, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-B, -L * .4, -B, -L * 1.05, -B * .3, -L); c.quadraticCurveTo(0, -L * .86, B * .3, -L); c.bezierCurveTo(B, -L * 1.05, B, -L * .4, 0, 0); }, vg(c, -L, 0, [[0, '#f8ecae'], [1, '#e8cf62']]), 1.7); c.strokeStyle = 'rgba(170,130,40,.45)'; c.lineWidth = 1; for (const q of [-.25, 0, .25]) { c.beginPath(); c.moveTo(0, -6); c.lineTo(B * q, -L * .74); c.stroke(); } c.restore(); }
    c.fillStyle = '#c98f2c'; for (let i = 0; i < 6; i++) { const a = i * 1.05; c.beginPath(); c.arc(Math.cos(a) * 7, Math.sin(a) * 7, 2.6, 0, 7); c.fill(); } }
  c.restore();
}
function stem(c, p, w = 6, col = '#5d7a4b') { curve(c, p, false); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = w + 3; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
function leaf(c, x, y, l, a, col = '#5f7f4c') { c.save(); c.translate(x, y); c.rotate(a); print(c, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * .45, -l * .26, l, 0); c.quadraticCurveTo(l * .45, l * .22, 0, 0); }, col, 1.7); c.beginPath(); c.moveTo(4, 0); c.lineTo(l * .85, 0); c.strokeStyle = 'rgba(235,235,190,.4)'; c.lineWidth = 1.3; c.stroke(); c.restore(); }
function gloryBud(c, x, y, s, a) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); print(c, () => curve(c, [[-7, 2], [-11, -22], [-4, -52], [0, -62], [5, -50], [10, -22], [7, 2]]), vg(c, -60, 0, [[0, '#7c86c9'], [.7, '#c9cbe6'], [1, '#eef0ea']]), 1.8); c.strokeStyle = 'rgba(50,50,110,.55)'; c.lineWidth = 1.4; for (const q of [-5, 1, 6]) { c.beginPath(); c.moveTo(q, -4); c.quadraticCurveTo(q + 9, -28, q * .2, -56); c.stroke(); } c.restore(); }

// ---------- 石頭 ----------
const RK = [[-215, 60], [-232, -60], [-186, -172], [-96, -238], [24, -258], [136, -214], [214, -112], [232, 14], [206, 118], [110, 168], [-60, 172], [-172, 138]];
function rock(c, x, y, s, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  print(c, () => curve(c, RK), vg(c, -260, 170, [[0, '#b9b8b4'], [.45, '#8b8f97'], [1, '#4a5267']]), 4.2);
  c.save(); curve(c, RK); c.clip(); const R = rng(9);
  c.fillStyle = 'rgba(38,42,66,.38)'; curve(c, [[60, -270], [96, -120], [40, -10], [96, 90], [30, 190], [260, 190], [260, -200]]); c.fill();
  c.strokeStyle = INK; c.lineCap = 'round'; for (const [p, w] of [[[[-96, -232], [-70, -150], [-118, -70], [-96, 10]], 3.4], [[[24, -252], [52, -160], [18, -92], [48, -20], [26, 50]], 3.6], [[[214, -108], [140, -80], [120, -10], [150, 60]], 2.8], [[[-228, -40], [-168, -20], [-150, 50], [-178, 120]], 2.8], [[[-96, 10], [-30, 40], [26, 50], [70, 100], [60, 166]], 3]]) { curve(c, p, false); c.lineWidth = w; c.stroke(); }
  c.strokeStyle = 'rgba(43,37,49,.42)'; for (let i = 0; i < 95; i++) { const px = (R() - .5) * 450, py = -240 + R() * 400, l = 14 + R() * 34; c.lineWidth = .9 + R() * 1.6; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + 5, py + l * .5, px - 5 + R() * 6, py + l); c.stroke(); }
  c.fillStyle = 'rgba(244,240,222,.50)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(-150 + R() * 200, -210 + R() * 110, 2 + R() * 6, 1.4 + R() * 3, R() * 3, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(96,120,74,.75)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(-200 + R() * 400, 118 + R() * 60, 5 + R() * 12, 3 + R() * 5, 0, 0, 7); c.fill(); }
  c.restore();
  const tag = (tx, ty, a, col, str) => { c.save(); c.translate(tx, ty); c.rotate(a); c.fillStyle = 'rgba(30,26,46,.35)'; c.fillRect(-29, -88, 66, 184); print(c, () => { c.beginPath(); c.rect(-32, -92, 64, 184); }, col, 2.4); c.strokeStyle = 'rgba(43,37,49,.6)'; c.lineWidth = 1.2; c.strokeRect(-26, -86, 52, 172); c.fillStyle = INK; c.font = `900 38px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; str.forEach((ch, i) => c.fillText(ch, 0, (i - (str.length - 1) / 2) * 50)); c.restore(); };
  tag(-62, -62, -.05, '#efe0b4', ['11', '點', '睡']); tag(72, -28, .06, '#d9a08a', ['7', '點', '起']);
  c.restore();
}

// ---------- 阿哲（面向右，flip 後面向左） ----------
const LINE = INK, CREAM = '#f1d9b8', rot = (p, a, o = [0, 0]) => [o[0] + p[0] * Math.cos(a) - p[1] * Math.sin(a), o[1] + p[0] * Math.sin(a) + p[1] * Math.cos(a)], back = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2, lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
function samp(p, closed, step = 2.6) {
  const n = p.length, o = [], g = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  if (!closed) o.push(p[n - 1]); return o;
}
const wob = p => p, line = (c, p) => { c.beginPath(); p.forEach((v, i) => i ? c.lineTo(...v) : c.moveTo(...v)); };
function stroke(c, p, w, seed, col = INK) { c.lineCap = c.lineJoin = 'round'; line(c, p); if (w > 15) { c.strokeStyle = INK; c.lineWidth = w + 3; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); } else { c.strokeStyle = col; c.lineWidth = w * .40; c.stroke(); } }
const ink = (c, p, w, seed, o = {}) => stroke(c, samp(p, o.closed), w, seed, o.col);
function shape(c, p, fill, w, seed, o = {}) { const q = samp(p, true), path = () => { line(c, q); c.closePath(); }; c.save(); c.translate(1.2, .9); path(); c.fillStyle = fill; c.fill(); if (o.inside) { c.save(); c.clip(); o.inside(); c.restore(); } c.restore(); if (w) { path(); c.strokeStyle = INK; c.lineWidth = Math.max(1.4, w * .34); c.lineJoin = 'round'; c.stroke(); } }
function limb(c, a, b, d, w0, w1, col, lw, seed) { const n = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; }, n1 = n(a, b), n2 = n(b, d), m = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2], wm = (w0 + w1) / 2 * 1.06; shape(c, [[a[0] + n1[0] * w0, a[1] + n1[1] * w0], [b[0] + m[0] * wm, b[1] + m[1] * wm], [d[0] + n2[0] * w1, d[1] + n2[1] * w1], [d[0] - n2[0] * w1, d[1] - n2[1] * w1], [b[0] - m[0] * wm, b[1] - m[1] * wm], [a[0] - n1[0] * w0, a[1] - n1[1] * w0]], col, lw, seed); }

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
  const g = Math.sin(t * 5.2 + seed) * 2.4 * wind; shape(c, [[31, -22], [22, -15], [15, -23], [8, -11], [0, -14], [-3, 4], [-11, 2], [-12, 20], [-22, 16], [-31, 21], [-39, 2], [-37 - g, -14], [-46 - g, -24], [-33, -33], [-34 - g, -46], [-15, -46], [-6 - g, -57], [6, -47], [22, -48], [35, -36]].map(hp), '#322c3e', 5, seed + 27, { amp: .8 }); shape(c, [[-13, -1], [-8, -4], [-4, 1], [-7, 8], [-13, 7]].map(hp), CREAM, 3.2, seed + 28, { amp: .5 });
  const E = hp([19, -3]); if (eye === 'dot') { c.fillStyle = LINE; c.beginPath(); c.arc(...E, 3.7, 0, 7); c.fill(); } else if (eye === 'shut') ink(c, [hp([13, -2]), hp([19, 1]), hp([25, -2])], 3.4, seed + 29); else { c.beginPath(); c.arc(...E, 8.6, 0, 7); c.fillStyle = '#fffef4'; c.fill(); ink(c, [0, 1, 2, 3, 4, 5].map(i => [E[0] + Math.cos(i * 1.047) * 8.6, E[1] + Math.sin(i * 1.047) * 8.6]), 3.4, seed + 29, { closed: true, amp: .4 }); c.fillStyle = LINE; c.beginPath(); c.arc(E[0] + 2, E[1], 3, 0, 7); c.fill(); }
  if (eye === 'wide') ink(c, [hp([10, -19]), hp([18, -23]), hp([26, -19])], 3.6, seed + 30); if (o.tired) ink(c, [hp([12, 6]), hp([18, 9]), hp([24, 7])], 2.8, seed + 31);
  if (mouth > .12) { c.beginPath(); c.ellipse(...hp([24, 15]), 4.4, 2 + mouth * 5, 0, 0, 7); c.fillStyle = '#9c3b2c'; c.fill(); ink(c, [0, 1, 2, 3, 4, 5].map(i => { const m = hp([24, 15]); return [m[0] + Math.cos(i * 1.047) * 4.6, m[1] + Math.sin(i * 1.047) * (2 + mouth * 5)]; }), 2.6, seed + 32, { closed: true, amp: .3 }); } else ink(c, [hp([17, 17]), hp([26, 15])], 3.2, seed + 32);
  arm(hands[0], 1); c.restore();
}
// ---------- 背景（不變的部分先畫好） ----------
let BG, PAPER, SPECK;
function setup() {
  BG = cv(2300, 1300); let c = BG.getContext('2d'); c.translate(190, 110);
  c.fillStyle = vg(c, -110, 900, [[0, '#1d2f63'], [.32, '#35568f'], [.62, '#7d9fb4'], [.84, '#d9d6b0'], [1, '#efe2b4']]); c.fillRect(-190, -110, 2300, 1300);
  const mg = c.createRadialGradient(1370, 250, 80, 1370, 250, 420); mg.addColorStop(0, 'rgba(250,240,205,.55)'); mg.addColorStop(1, 'rgba(250,240,205,0)'); c.fillStyle = mg; c.fillRect(800, -200, 1200, 1000); c.fillStyle = '#f6ecc8'; c.beginPath(); c.arc(1370, 250, 118, 0, 7); c.fill();
  const R = rng(4); // 雲帶
  for (const [y, h, a] of [[318, 34, .55], [420, 22, .4], [180, 18, .3]]) { c.save(); c.globalAlpha = a; c.filter = 'blur(9px)'; for (let i = 0; i < 5; i++) { const x = -150 + i * 470 + R() * 160, w = 380 + R() * 260; c.fillStyle = c.createLinearGradient(x, 0, x + w, 0); c.fillStyle.addColorStop(0, 'rgba(240,232,204,0)'); c.fillStyle.addColorStop(.5, 'rgba(240,232,204,1)'); c.fillStyle.addColorStop(1, 'rgba(240,232,204,0)'); c.beginPath(); c.ellipse(x + w / 2, y + R() * 26, w / 2, h * (.5 + R() * .5), 0, 0, 7); c.fill(); } c.restore(); }
  const ridge = (pts, top, bot, y0, y1, lw) => { const path = () => { c.beginPath(); c.moveTo(-190, 1300); c.lineTo(-190, pts[0][1]); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } c.lineTo(2110, pts.at(-1)[1]); c.lineTo(2110, 1300); c.closePath(); }; path(); c.fillStyle = vg(c, y0, y1, [[0, top], [1, bot]]); c.fill(); c.strokeStyle = `rgba(40,44,74,${lw})`; c.lineWidth = 2; c.stroke(); };
  ridge([[-190, 640], [60, 610], [250, 520], [420, 470], [560, 540], [760, 620], [1000, 600], [1220, 560], [1460, 610], [1700, 560], [1900, 590], [2110, 560]], '#54749a', 'rgba(210,214,186,.2)', 470, 760, .35);
  ridge([[-190, 720], [120, 700], [360, 740], [620, 690], [860, 720], [1160, 700], [1420, 650], [1640, 600], [1820, 660], [2110, 640]], '#3a567c', 'rgba(200,206,180,.25)', 600, 880, .5);
  c.fillStyle = vg(c, 700, 860, [[0, 'rgba(238,230,196,0)'], [.5, 'rgba(238,230,196,.75)'], [1, 'rgba(238,230,196,0)']]); c.fillRect(-190, 700, 2300, 160);
  // 山頂
  const hill = () => { c.beginPath(); c.moveTo(-190, 1300); c.lineTo(-190, 1010); c.quadraticCurveTo(300, 900, 700, 866); c.quadraticCurveTo(960, 850, 1230, 868); c.quadraticCurveTo(1640, 910, 2110, 1040); c.lineTo(2110, 1300); c.closePath(); }; hill(); c.fillStyle = vg(c, 850, 1150, [[0, '#7f9a6a'], [.35, '#4f7058'], [1, '#22384a']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); c.save(); hill(); c.clip(); c.lineCap = 'round'; for (let i = 0; i < 620; i++) { const x = -180 + R() * 2280, y = 860 + R() * 330, l = 10 + R() * 24; c.strokeStyle = R() < .6 ? 'rgba(28,46,48,.38)' : 'rgba(214,220,160,.22)'; c.lineWidth = 1 + R() * 1.8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y - l * .6, x + 8 - R() * 16, y - l); c.stroke(); } c.restore();
  // 紙紋：直向纖維加細顆粒
  PAPER = cv(W, H); c = PAPER.getContext('2d'); const n = cv(960, 540), q = n.getContext('2d'), d = q.createImageData(960, 540); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (R() - .5) * 170; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); c.drawImage(n, 0, 0, 960, 30, 0, 0, W, H); c.globalAlpha = .55; c.drawImage(n, 0, 0, W, H); c.globalAlpha = .25; c.drawImage(n, 0, 200, 40, 40, 0, 0, W, H);
  SPECK = Array.from({ length: 150 }, () => [R() * W, R() * H, .6 + R() * 2.4, R()]);
}
function subtitle(c, who, text, a) {
  if (a <= 0) return; c.save(); c.globalAlpha = a; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `700 46px ${SERIF}`; const w = c.measureText(text).width, x = (W - w - 236) / 2, y = 1000; c.fillStyle = 'rgba(28,26,48,.35)'; c.fillRect(x - 22, y - 38, w + 290, 86);
  print(c, () => { c.beginPath(); c.rect(x - 30, y - 45, w + 290, 86); }, '#f3e7c6', 2.6); c.fillStyle = '#b5402f'; c.fillRect(x - 18, y - 33, 196, 62); c.fillStyle = '#f8eed2'; c.font = `900 31px ${SERIF}`; c.textAlign = 'center'; c.fillText(who, x + 80, y - 1); c.textAlign = 'left'; c.fillStyle = INK; c.font = `700 46px ${SERIF}`; c.fillText(text, x + 206, y - 1); c.restore();
}

export function draw(c, time) {
  if (!BG) setup(); const t = Math.floor(time * 12) / 12, z = lerp(1, 1.16, io(seg(time, 2.6, 7.2))), px = lerp(960, 940, io(seg(time, 2.6, 7.2))), py = lerp(560, 640, io(seg(time, 2.6, 7.2)));
  c.save(); c.translate(960, 540); c.scale(z, z); c.translate(-px, -py + 20 * (1 - out(seg(time, 0, 2.4))));
  c.drawImage(BG, -190, -110);
  const arrive = out(seg(t, .5, 3.1)), walking = t < 3.05, nx = lerp(1900, 1262, arrive), ny = lerp(1010, 884, arrive), up = io(seg(t, 3.5, 4.1)), shock = seg(t, 4.0, 4.25), blink = t > 5.95 && t < 6.1 ? .05 : 1;
  // 遠處的草
  for (let i = 0; i < 16; i++) blade(c, 150 + i * 112 + (i * 53 % 40), 900 + (i * 37 % 22), 70 + (i * 29 % 60), (i % 2 ? 26 : -30), 9, i % 3 ? '#6b8a5c' : '#8fa368', t, i);
  c.fillStyle = 'rgba(24,32,54,.38)'; c.beginPath(); c.ellipse(965, 884, 270, 24, 0, 0, 7); c.fill();
azhe(c, { x: nx, y: ny, s: 1.72, flip: -1, col: '#4a5a9a', shade: '#33407a', tired: true, t, lean: shock > .1 ? -.08 : lerp(.12, .30, seg(t, 2.7, 3.2)), walk: walking ? t * 6.6 : null, hands: shock > .1 ? [[60, -108], [52, -82]] : [lerp2([24, -34], [70, -84], io(seg(t, 2.7, 3.2))), lerp2([10, -30], [64, -60], io(seg(t, 2.7, 3.2)))], head: shock > .1 ? -.12 : .10, eye: shock > .1 ? (blink < 1 ? 'shut' : 'wide') : 'dot', seed: 3, wind: .6 });
  rock(c, 962, 720, .93, Math.sin(t * 9) * .006 * (t > 3 && t < 3.6 ? 1 : 0));
  // 牽牛花的藤，夜裡是閉著的
  stem(c, [[742, 890], [716, 800], [752, 716], [738, 640], [790, 580]], 5); leaf(c, 722, 806, 58, 2.7); leaf(c, 750, 716, 54, -.5); leaf(c, 742, 648, 48, 2.9); gloryBud(c, 792, 584, .95, .5 + Math.sin(t) * .03); gloryBud(c, 716, 770, .8, -.7);
  azhe(c, { x: lerp(610, 652, up), y: 892, s: 1.72, col: '#dca43c', shade: '#b97f2a', t, crouch: 1 - up, lean: lerp(.60, -.02, up), hands: up > .3 ? [[68, -94], [20, -26]] : [[34, -44], [28, -30]], head: lerp(-.32, -.02, up), eye: shock > .1 ? (blink < 1 ? 'shut' : 'wide') : 'dot', mouth: t > 4.7 && t < 7.1 ? Math.abs(Math.sin(t * 9.3)) * (.45 + .55 * Math.sin(t * 3.7) ** 2) : 0, seed: 8, wind: .6 });
  // 前景：月見草在半夜的阿哲走近時打開
  const op = io(seg(t, 1.5, 3.6)), sw = Math.sin(t * 1.1) * 6; stem(c, [[1560, 1130], [1548, 980], [1580, 850], [1566 + sw, 730]], 8, '#6d7f4a'); for (const [y, a, l] of [[1000, .5, 92], [930, 2.7, 84], [870, .3, 74], [812, 2.9, 62]]) leaf(c, 1562, y, l, a - .3, '#68854f'); primrose(c, 1566 + sw, 722, 1.35, op, .1); primrose(c, 1618 + sw * .8, 806, 1.0, clamp(op * 1.3 - .25), .5); primrose(c, 1514 + sw * .8, 838, .85, clamp(op * 1.2 - .35), -.5);
  stem(c, [[1700, 1140], [1716, 1010], [1700 + sw, 900]], 7, '#6d7f4a'); leaf(c, 1712, 1010, 76, .3); primrose(c, 1700 + sw, 890, 1.1, clamp(op * 1.15 - .1), -.2);
  for (const [x, y, l, b, w, k] of [[60, 1150, 420, 150, 34, '#5a7a50'], [150, 1160, 520, -70, 38, '#3f6350'], [250, 1150, 330, 190, 30, '#a59a4c'], [330, 1160, 390, 60, 32, '#54784f'], [430, 1160, 250, -120, 26, '#7e9456'], [1810, 1160, 470, -150, 36, '#4b6d50'], [1880, 1160, 380, 60, 34, '#a59a4c'], [1470, 1160, 260, -110, 26, '#557a52']]) blade(c, x, y, l, b, w, k, t, x);
  c.restore();
  // 印刷質感
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = .34; c.drawImage(PAPER, 0, 0); c.globalCompositeOperation = 'multiply'; c.globalAlpha = .5; c.fillStyle = '#f6e9cb'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  const f = Math.floor(time * 6); c.fillStyle = '#fbf5e2'; for (const [x, y, r, k] of SPECK) { c.globalAlpha = ((k * 97 + f * .37) % 1) < .55 ? .55 : .12; c.beginPath(); c.arc(x, y, r * .8, 0, 7); c.fill(); } c.globalAlpha = 1;
  subtitle(c, '白天的阿哲', '你為什麼每天晚上都把它推回來？', Math.min(seg(time, 4.6, 4.85), 1 - seg(time, 7.5, 7.8)));
}
