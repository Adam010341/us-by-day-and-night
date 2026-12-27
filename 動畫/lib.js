'use strict';
// 共用工具、角色與石頭。所有畫面都由時間 t 決定，同一個 t 每次畫出來都一樣。
const W = 1920, H = 1080, FPS = 24;
const SANS = '"Noto Sans CJK TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
const SERIF = '"Noto Serif CJK TC","Noto Serif TC","PMingLiU",serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = x => x * x * (3 - 2 * x);
const out = x => 1 - Math.pow(1 - x, 3);
const back = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

function smooth(c, p) {
  const n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath(); c.moveTo(...m(p[n - 1], p[0]));
  for (let i = 0; i < n; i++) { const q = m(p[i], p[(i + 1) % n]); c.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); }
  c.closePath();
}
function poly(c, p) { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); }
function rounded(c, p, r) {
  const n = p.length; c.beginPath();
  c.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
  for (let i = 0; i < n; i++) { const b = p[(i + 1) % n]; c.arcTo(p[i][0], p[i][1], b[0], b[1], r); }
  c.closePath();
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function ell(c, x, y, a, b, rot = 0) { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, 7); }
function glow(c, x, y, r, col, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.35, `rgba(${col},${a * .45})`); g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function vgrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, k]) => g.addColorStop(o, k)); return g; }

// 先畫在暫存層，再統一打光，人物才會融進場景
const LAYERS = [];
let depth = 0;
function layer(c, draw, tint) {
  const cv = LAYERS[depth] || (LAYERS[depth] = document.createElement('canvas'));
  if (cv.width !== c.canvas.width || cv.height !== c.canvas.height) { cv.width = c.canvas.width; cv.height = c.canvas.height; }
  const l = cv.getContext('2d');
  l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.clearRect(0, 0, cv.width, cv.height);
  l.setTransform(c.getTransform()); depth++; draw(l); depth--;
  if (tint) { l.globalCompositeOperation = 'source-atop'; tint(l); }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cv, 0, 0); c.restore();
}

// ---------- 石頭 ----------
const ST = [[-.98, .30], [-.94, -.25], [-.64, -.72], [-.15, -.98], [.38, -.93], [.82, -.58], [1, -.05], [.95, .48], [.64, .86], [.05, .95], [-.55, .90], [-.90, .66]];
const SI = [[-.38, -.36], [.32, -.48], [.56, .14], [.06, .42], [-.56, .24]];
const SF = [
  [[ST[2], ST[3], ST[4], SI[1], SI[0]], 0], [[ST[4], ST[5], ST[6], SI[2], SI[1]], 2], [[ST[6], ST[7], ST[8], SI[2]], 4],
  [[ST[8], ST[9], ST[10], SI[3], SI[2]], 4], [[ST[10], ST[11], ST[0], SI[4], SI[3]], 3], [[ST[0], ST[1], ST[2], SI[0], SI[4]], 1], [SI, 2]];
const ROCK = ['#a7a3bd', '#918daa', '#7d7997', '#696583', '#565270'];
function stone(c, x, y, r, o = {}) {
  c.save(); c.translate(x, y); c.rotate(o.rot || 0); c.scale(r, r);
  rounded(c, ST, .10); c.save(); c.clip();
  c.fillStyle = ROCK[2]; c.fillRect(-1.2, -1.2, 2.4, 2.4);
  for (const [p, k] of SF) { poly(c, p); c.fillStyle = ROCK[k]; c.fill(); c.strokeStyle = ROCK[k]; c.lineWidth = .012; c.stroke(); }
  const R = rng(o.seed || 7);
  for (let i = 0; i < 90; i++) { const a = R() * 6.28, d = Math.sqrt(R()); ell(c, Math.cos(a) * d, Math.sin(a) * d, .006 + R() * .016, .004 + R() * .009, R() * 3); c.fillStyle = R() < .5 ? 'rgba(50,46,72,.22)' : 'rgba(225,222,240,.20)'; c.fill(); }
  c.strokeStyle = 'rgba(52,48,76,.55)'; c.lineWidth = .013; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(.42, -.92); c.lineTo(.36, -.70); c.lineTo(.46, -.56); c.lineTo(.40, -.40); c.stroke();
  c.beginPath(); c.moveTo(-.93, .42); c.lineTo(-.74, .46); c.lineTo(-.64, .60); c.stroke();
  c.fillStyle = vgrad(c, .1, 1, [[0, 'rgba(38,33,62,0)'], [1, 'rgba(38,33,62,.45)']]); c.fillRect(-1.2, .1, 2.4, 1);
  c.restore();
  if (typeof STYLE !== 'undefined' && STYLE && (STYLE.ink || STYLE.rock)) { rounded(c, ST, .10); const m = c.getTransform(); c.strokeStyle = '#1d1b2a'; c.lineWidth = (STYLE.ink || STYLE.rock) * 1.15 / Math.hypot(m.a, m.b); c.stroke(); }
  for (const n of o.notes || []) note(c, ...n);
  for (const w of o.words || []) if (w.a > 0) {
    c.save(); c.translate(w.x, w.y); c.rotate(w.rot || 0); c.font = `900 ${w.s}px ${SERIF}`; c.textAlign = 'left'; c.textBaseline = 'middle';
    const tot = c.measureText(w.t).width; let px = -tot / 2; const n = [...w.t];
    n.forEach((ch, i) => { const a = clamp(w.a * n.length - i); c.globalAlpha = a; c.fillStyle = 'rgba(48,42,72,.55)'; c.fillText(ch, px + .008, .010); c.fillStyle = '#f4f0ff'; c.fillText(ch, px, (1 - a) * -.03); px += c.measureText(ch).width; });
    c.restore();
  }
  c.restore();
}
function note(c, x, y, rot, col, text, w = .3, fs = .092) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = 'rgba(40,34,62,.32)'; poly(c, [[-w / 2 + .012, -.09], [w / 2 + .02, -.085], [w / 2 + .012, .125], [-w / 2 + .02, .12]]); c.fill();
  c.fillStyle = col; poly(c, [[-w / 2, -.1], [w / 2, -.1], [w / 2 + .006, .09], [w / 2 - .03, .108], [-w / 2, .1]]); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-.05, -.125, .10, .045);
  c.fillStyle = '#3a3450'; c.font = `700 ${fs}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, .008); c.restore();
}

// ---------- 坐著的阿哲（child 為小時候） ----------
function sitter(c, o) {
  const ch = !!o.child, K = {
    skin: '#f1caa9', skin2: '#d8a384', hair: '#2d2839', hair2: '#453d57', top: ch ? '#f0b64c' : '#dd9b3b', top2: ch ? '#c98a2f' : '#b3742a', leg: ch ? '#6f7fb5' : '#465078', leg2: ch ? '#56649a' : '#343c60', sock: '#ece7dc', ...(o.pal || {}) };
  const b = o.breath || 0, rel = o.rel || 0;
  c.save(); c.translate(o.x, o.y); c.rotate(o.rot || 0); c.scale(o.s * (o.flip ? -1 : 1), o.s); c.lineCap = 'round'; c.lineJoin = 'round';
  // 身體
  smooth(c, [[-92, 6], [-108, -52], [-92, -124], [-54, -176], [0, -186 - b], [54, -176], [92, -124], [108, -52], [92, 6]]); c.fillStyle = K.top; c.fill();
  c.save(); c.clip(); c.fillStyle = K.top2; c.globalAlpha = .55; smooth(c, [[20, 10], [40, -90], [30, -190], [130, -190], [130, 10]]); c.fill(); c.restore();
  ell(c, 0, -170 - b, 62, 25); c.fillStyle = K.top2; c.fill();
  // 腿
  for (const s of [-1, 1]) {
    smooth(c, [[s * 96, 4], [s * 90, -56], [s * 62, -108], [s * 24, -104], [s * 6, -48], [s * 8, 4]]); c.fillStyle = s < 0 ? K.leg : K.leg2; c.fill();
    ell(c, s * 42, 2, 40, 15); c.fillStyle = K.sock; c.fill(); c.fillStyle = 'rgba(70,60,90,.18)'; ell(c, s * 42, 8, 36, 8); c.fill();
  }
  if (o.hold === 'stone') stone(c, 0, -74, 46, { seed: 3, rot: .1 });
  if (o.hold === 'phone') { c.save(); c.translate(0, -98); c.rotate(.06); rr(c, -23, -38, 46, 74, 8); c.fillStyle = '#1b1d33'; c.fill(); rr(c, -19, -34, 38, 66, 5); c.fillStyle = '#2b2f50'; c.fill(); ell(c, -10, -25, 5, 5); c.fillStyle = '#11132a'; c.fill(); c.restore(); }
  // 手臂
  for (const s of [-1, 1]) {
    const hx = lerp(s * (o.hold === 'phone' ? 26 : 16), s * 104, rel), hy = lerp(o.hold === 'phone' ? -84 : -58, -10, rel), ex = s * lerp(122, 126, rel), ey = lerp(-66, -70, rel);
    const arm = (w, k, dy) => { c.beginPath(); c.moveTo(s * 74, -136 + dy); c.quadraticCurveTo(ex, ey + dy, hx + s * 8, hy + dy); c.strokeStyle = k; c.lineWidth = w; c.stroke(); };
    arm(40, K.top2, 3); arm(34, K.top, 0);
    ell(c, hx, hy, 15, 14); c.fillStyle = K.skin; c.fill();
  }
  // 頭
  c.save(); c.translate(0, -172 - b); c.rotate(o.tilt || 0); c.translate(0, o.drop || 0); const hs = ch ? 1.16 : 1; c.scale(hs, hs); c.translate(0, 172);
  smooth(c, [[-76, -226], [-88, -276], [-66, -326], [-12, -350], [44, -342], [84, -300], [86, -246], [70, -206], [-62, -206]]); c.fillStyle = K.hair; c.fill();
  for (const s of [-1, 1]) { ell(c, s * 62, -222, 11, 14); c.fillStyle = K.skin2; c.fill(); }
  smooth(c, [[-66, -252], [-62, -204], [-36, -174], [0, -166], [36, -174], [62, -204], [66, -252], [44, -304], [0, -316], [-44, -304]]); c.fillStyle = K.skin; c.fill();
  c.save(); c.clip(); c.fillStyle = K.skin2; c.globalAlpha = .38; smooth(c, [[36, -160], [44, -215], [34, -300], [90, -300], [90, -160]]); c.fill(); c.restore();
  const g = o.gaze || [0, 0], eo = o.eyes ?? .55, gx = g[0], gy = g[1];
  for (const s of [-1, 1]) {
    const x = s * 27 + gx, y = -219 + gy;
    ell(c, s * 40, -201, 12, 7); c.fillStyle = ch ? 'rgba(236,120,100,.38)' : 'rgba(220,110,100,.20)'; c.fill();
    c.strokeStyle = '#3a2f42'; c.fillStyle = '#3a2f42'; c.lineWidth = 4.2;
    if (eo < .12) { c.beginPath(); if (o.happy) { c.moveTo(x - 10, y + 2); c.quadraticCurveTo(x, y - 8, x + 10, y + 2); } else { c.moveTo(x - 10, y); c.quadraticCurveTo(x, y + 6, x + 10, y); } c.stroke(); }
    else { const h = 11 * eo + 1; ell(c, x, y + 2, 7.2, h); c.fill(); ell(c, x + 2.4, y - h * .2, 2.1, 2.3); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3.6; c.beginPath(); c.moveTo(x - 11, y - h + 3); c.quadraticCurveTo(x, y - h - 2, x + 11, y - h + 3); c.stroke(); }
    if (!ch) { c.strokeStyle = 'rgba(138,92,120,.55)'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x - 9, y + 16); c.quadraticCurveTo(x, y + 21, x + 9, y + 16); c.stroke(); }
    if (o.brow) { c.strokeStyle = K.hair; c.lineWidth = 4; c.beginPath(); c.moveTo(s * 16, -243 - o.brow * 5); c.lineTo(s * 38, -240 + o.brow * 3); c.stroke(); }
  }
  if (o.beard) { smooth(c, [[-66, -216], [-50, -206], [-26, -204], [0, -202], [26, -204], [50, -206], [66, -216], [64, -168], [36, -134], [0, -120], [-36, -134], [-64, -168]]); c.fillStyle = K.hair; c.fill(); c.strokeStyle = K.hair2; c.lineWidth = 4; for (const x of [-30, -10, 12, 32]) { c.beginPath(); c.moveTo(x, -170); c.quadraticCurveTo(x + 4, -156, x - 2, -144); c.stroke(); } }
  c.strokeStyle = o.beard ? '#5a3330' : '#8d5648'; c.lineWidth = 3.4; c.beginPath(); const m = o.talk || 0;
  if (m > .15) { ell(c, 0, -189, 7, 2 + 6 * m); c.fillStyle = '#8a4a48'; c.fill(); }
  else if (o.mouth === 'smile') { c.moveTo(-11, -191); c.quadraticCurveTo(0, -181, 11, -191); c.stroke(); }
  else if (o.mouth === 'sad') { c.moveTo(-9, -186); c.quadraticCurveTo(0, -193, 9, -186); c.stroke(); }
  else { c.moveTo(-8, -188); c.lineTo(8, -188); c.stroke(); }
  // 瀏海與翹髮
  c.beginPath(); c.moveTo(-76, -216); c.quadraticCurveTo(-74, -250, -58, -266); c.quadraticCurveTo(-54, -248, -44, -236); c.quadraticCurveTo(-38, -256, -28, -268); c.quadraticCurveTo(-20, -250, -8, -240); c.quadraticCurveTo(-4, -258, 8, -270); c.quadraticCurveTo(16, -252, 30, -240); c.quadraticCurveTo(34, -256, 44, -266); c.quadraticCurveTo(58, -250, 76, -216);
  c.quadraticCurveTo(98, -300, 48, -334); c.quadraticCurveTo(-4, -362, -58, -330); c.quadraticCurveTo(-98, -296, -76, -216); c.closePath(); c.fillStyle = K.hair; c.fill();
  c.strokeStyle = K.hair2; c.lineWidth = 5; c.beginPath(); c.moveTo(-48, -308); c.quadraticCurveTo(-14, -330, 26, -320); c.stroke();
  const f = (o.float || 0) * 14; c.strokeStyle = K.hair; c.lineWidth = 8;
  if (!o.nocow) { c.beginPath(); c.moveTo(6, -342); c.quadraticCurveTo(2, -370 - f, 26, -376 - f); c.stroke(); c.beginPath(); c.moveTo(-10, -342); c.quadraticCurveTo(-20, -362 - f, -36, -362 - f); c.stroke(); }
  c.restore(); c.restore();
}
const blink = (t, k = 0) => { const p = (t + k) % 3.3; return p < .14 ? .05 : 1; };
const talk = (t, a, b) => t > a && t < b ? Math.abs(Math.sin((t - a) * 10.5)) * (.55 + .45 * Math.sin((t - a) * 4.1)) : 0;

// ---------- 全畫面效果 ----------
let NOISE;
function grain(c, t) {
  if (!NOISE) { NOISE = document.createElement('canvas'); NOISE.width = NOISE.height = 256; const n = NOISE.getContext('2d'), d = n.createImageData(256, 256), R = rng(99); for (let i = 0; i < d.data.length; i += 4) { const v = R() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } n.putImageData(d, 0, 0); }
  const k = Math.floor(t * 8); c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .07; c.translate(-(k * 73 % 256), -(k * 131 % 256)); c.fillStyle = c.createPattern(NOISE, 'repeat'); c.fillRect(0, 0, W + 256, H + 256); c.restore();
}
function vignette(c, a, col = '10,8,30') { const g = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.08); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function fade(c, a, col = '6,8,24') { if (a > 0) { c.fillStyle = `rgba(${col},${a})`; c.fillRect(0, 0, W, H); } }
function subtitle(c, who, text, cx = W / 2, a) {
  if (a <= 0) return; c.save(); c.globalAlpha = a; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = `700 46px ${SANS}`; const w2 = c.measureText(text).width; c.font = `500 34px ${SANS}`; const w1 = who ? c.measureText(who).width + 26 : 0; let x = cx - (w1 + w2) / 2; const y = 990;
  rr(c, x - 34, y - 42, w1 + w2 + 68, 84, 18); c.fillStyle = 'rgba(10,12,34,.62)'; c.fill();
  if (who) { c.fillStyle = '#ffd48a'; c.fillText(who, x, y + 2); x += w1; }
  c.font = `700 46px ${SANS}`; c.fillStyle = '#fff'; c.fillText(text, x, y); c.restore();
}
