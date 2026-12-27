'use strict';
// 每個鏡頭：dur 秒數、draw(c, t) 畫面、subs 字幕 [開始, 結束, 角色, 台詞]
const NOTES = [[-.52, -.34, -.16, '#ffe08a', '11 點睡', .36, .11], [.50, -.30, .14, '#ffb3a7', '7 點起', .34, .11], [-.30, .56, .10, '#b9e3c6', '少滑手機', .42, .10], [.52, .40, -.10, '#a9d3f5', '早睡早起', .42, .10]];

// ---------- 片頭 ----------
function sTitle(c, t) {
  c.fillStyle = vgrad(c, 0, H, [[0, '#141a45'], [.6, '#35397c'], [1, '#6a568f']]); c.fillRect(0, 0, W, H);
  const R = rng(5); for (let i = 0; i < 130; i++) { const x = R() * W, y = R() * 700, r = .8 + R() * 1.9; c.globalAlpha = .35 + .5 * Math.abs(Math.sin(t * (1 + R()) + i)); ell(c, x, y, r, r); c.fillStyle = '#e8ecff'; c.fill(); } c.globalAlpha = 1;
  glow(c, 1560, 250, 420, '255,236,190', .55); ell(c, 1560, 250, 118, 118); c.fillStyle = '#ffeec4'; c.fill(); c.fillStyle = 'rgba(226,196,140,.45)'; for (const [x, y, r] of [[1522, 222, 24], [1592, 290, 17], [1586, 206, 11]]) { ell(c, x, y, r, r * .9); c.fill(); }
  c.fillStyle = '#2b2c63'; c.beginPath(); c.moveTo(0, 900); c.quadraticCurveTo(500, 760, 980, 700); c.quadraticCurveTo(1500, 620, 1920, 430); c.lineTo(1920, 1080); c.lineTo(0, 1080); c.fill();
  const A = [260, 1010], B = [1920, 520], ang = Math.atan2(B[1] - A[1], B[0] - A[0]), len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  c.fillStyle = vgrad(c, 500, 1080, [[0, '#24224f'], [1, '#14132f']]); poly(c, [[0, 1088], [A[0], A[1]], [B[0], B[1]], [1920, 1080], [0, 1080]]); c.fill();
  c.strokeStyle = 'rgba(255,232,186,.35)'; c.lineWidth = 4; c.beginPath(); c.moveTo(...A); c.lineTo(...B); c.stroke();
  const d = 760 + out(seg(t, 0, 3.6)) * 150 - Math.sin(t * 5) * 5, r = 138;
  c.save(); c.translate(...A); c.rotate(ang);
  layer(c, l => {
    stone(l, d + 190, -r * .93, r, { rot: d / r, notes: NOTES });
    // 推石頭的側面阿哲
    const w = t * 5; l.lineCap = 'round'; l.lineJoin = 'round';
    const leg = (p, k) => { const fx = d - 78 + Math.cos(p) * 46, fy = -Math.max(0, Math.sin(p)) * 20 - 8, hx = d - 30, hy = -96; l.strokeStyle = k; l.lineWidth = 30; l.beginPath(); l.moveTo(hx, hy); l.quadraticCurveTo((hx + fx) / 2 + 26, (hy + fy) / 2, fx, fy); l.stroke(); ell(l, fx + 12, fy + 1, 22, 9); l.fillStyle = '#ece7dc'; l.fill(); };
    leg(w + Math.PI, '#343c60'); leg(w, '#465078');
    l.strokeStyle = '#dd9b3b'; l.lineWidth = 62; l.beginPath(); l.moveTo(d - 28, -104); l.lineTo(d + 18, -176); l.stroke();
    l.strokeStyle = '#b3742a'; l.lineWidth = 27; l.beginPath(); l.moveTo(d + 22, -178); l.quadraticCurveTo(d + 34, -128, d + 72, -140); l.stroke(); ell(l, d + 76, -141, 13, 13); l.fillStyle = '#f1caa9'; l.fill();
    ell(l, d + 38, -232, 40, 42); l.fillStyle = '#f1caa9'; l.fill();
    smooth(l, [[d - 12, -214], [d - 14, -264], [d + 18, -292], [d + 62, -284], [d + 78, -254], [d + 52, -254], [d + 40, -238], [d + 26, -214]]); l.fillStyle = '#2d2839'; l.fill();
    l.strokeStyle = '#2d2839'; l.lineWidth = 7; l.beginPath(); l.moveTo(d + 22, -286); l.quadraticCurveTo(d + 14, -308, d - 4, -312); l.stroke();
    l.lineWidth = 4; l.beginPath(); l.moveTo(d + 56, -228); l.lineTo(d + 70, -226); l.stroke();
  }, l => { l.setTransform(c.getTransform()); l.fillStyle = 'rgba(34,32,92,.40)'; l.fillRect(-500, -900, 3500, 1400); });
  c.restore();
  const a = out(seg(t, .3, 1.2)); c.save(); c.globalAlpha = a; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff6df'; c.font = `900 128px ${SERIF}`; c.fillText('石頭今晚不推了', 130, 300 - (1 - a) * 18);
  c.globalAlpha = out(seg(t, .9, 1.7)); c.font = `500 40px ${SANS}`; c.fillStyle = '#d5d6f5'; c.fillText('第 37 組　薛西弗斯的作息', 138, 384);
  c.font = `400 30px ${SANS}`; c.fillStyle = '#b1b3e0'; c.fillText('三個鏡頭的樣片，尚未配音', 138, 438); c.restore();
  vignette(c, .45); fade(c, seg(t, 3.5, 4));
}

// ---------- P11 石頭塞滿房間 ----------
function s11(c, t) {
  const hit = [1.1, 2.7, 4.3], g = hit.map(h => back(seg(t, h, h + .7)));
  let sh = 0; hit.forEach((h, i) => { const k = t - h; if (k > 0 && k < .6) sh += (1 - k / .6) * (7 + i * 5); });
  const r = 250 + 120 * g[0] + 165 * g[1] + 215 * g[2] + Math.sin(t * 2.2) * 4, end = seg(t, 7.9, 9);
  c.save(); c.translate(W / 2 + Math.sin(t * 61) * sh, H / 2 + Math.cos(t * 53) * sh); const z = 1 + .05 * io(seg(t, 0, 9)); c.scale(z, z); c.translate(-W / 2, -H / 2);
  c.fillStyle = vgrad(c, 0, 860, [[0, '#8b92bd'], [1, '#a9a6c9']]); c.fillRect(-60, -60, W + 120, 940);
  c.fillStyle = '#5d587f'; c.fillRect(-60, 860, W + 120, 300); c.fillStyle = '#726c96'; c.fillRect(-60, 850, W + 120, 16);
  c.strokeStyle = 'rgba(60,54,92,.25)'; c.lineWidth = 3; for (let i = -2; i < 12; i++) { c.beginPath(); c.moveTo(i * 210, 866); c.lineTo(i * 210 - 150 + (i - 5) * 30, 1140); c.stroke(); }
  // 窗
  c.fillStyle = '#e6e3f3'; rr(c, 150, 110, 400, 330, 10); c.fill(); c.fillStyle = vgrad(c, 130, 420, [[0, '#cfe6f7'], [1, '#fdf1d8']]); c.fillRect(172, 132, 356, 286);
  c.fillStyle = 'rgba(255,255,255,.75)'; for (const [x, y, q] of [[250, 220, 1], [420, 280, .8]]) { ell(c, x, y, 52 * q, 17 * q); c.fill(); ell(c, x + 26 * q, y - 13 * q, 30 * q, 17 * q); c.fill(); }
  c.fillStyle = '#e6e3f3'; c.fillRect(343, 132, 14, 286); c.fillRect(172, 268, 356, 14); c.fillRect(134, 436, 432, 18);
  c.fillStyle = 'rgba(255,246,222,.20)'; poly(c, [[172, 440], [528, 440], [980, 1080], [330, 1080]]); c.fill();
  // 時鐘下午 2:07
  const tilt = g[1] * .22 + g[2] * .2; c.save(); c.translate(820, 235 + g[2] * 30); c.rotate(tilt); ell(c, 5, 9, 84, 84); c.fillStyle = 'rgba(60,54,92,.25)'; c.fill(); ell(c, 0, 0, 82, 82); c.fillStyle = '#4b4670'; c.fill(); ell(c, 0, 0, 70, 70); c.fillStyle = '#fbf8f0'; c.fill();
  c.strokeStyle = '#4b4670'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { c.lineWidth = i % 3 ? 3 : 6; const a = i * Math.PI / 6; c.beginPath(); c.moveTo(Math.sin(a) * 58, -Math.cos(a) * 58); c.lineTo(Math.sin(a) * 64, -Math.cos(a) * 64); c.stroke(); }
  const hand = (a, l, w, k) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(a) * l, -Math.cos(a) * l); c.stroke(); }; hand((2 + 7 / 60) * Math.PI / 6, 34, 8, '#4b4670'); hand(7 * Math.PI / 30, 50, 5, '#4b4670'); hand(Math.floor(t * 2) / 2 * Math.PI / 3, 52, 2.5, '#e2574c'); c.restore();
  // 書桌
  const px = 90 * g[1] + 170 * g[2]; c.save(); c.translate(1480 + px, 860); c.rotate(.04 * g[1] + .13 * g[2]); c.fillStyle = '#7a5a5f'; c.fillRect(20, -236, 24, 240); c.fillRect(380, -236, 24, 240); c.fillStyle = '#96706f'; rr(c, -10, -262, 440, 34, 6); c.fill();
  for (const [x, h, w, k] of [[40, 118, 30, '#d4736a'], [74, 136, 26, '#5f8fc0'], [104, 108, 34, '#e0b25a'], [142, 128, 24, '#6aa38c']]) { c.fillStyle = k; c.fillRect(x, -262 - h, w, h); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 5, -262 - h + 16, w - 10, 6); }
  c.strokeStyle = '#4b4670'; c.lineWidth = 9; c.beginPath(); c.moveTo(340, -264); c.lineTo(320, -350); c.lineTo(270, -402); c.stroke(); c.fillStyle = '#e2574c'; poly(c, [[236, -384], [292, -436], [310, -390], [262, -350]]); c.fill(); c.restore();
  // 石頭
  const sx = 1290 - 30 * g[2], sy = 930 - r * .88;
  c.fillStyle = 'rgba(48,42,78,.35)'; ell(c, sx, 936, r * .92, 34); c.fill();
  c.strokeStyle = 'rgba(66,58,98,.55)'; c.lineWidth = 5; if (g[2] > 0) { const q = clamp(g[2]); for (const p of [[[980, -10], [940, 60], [975, 110], [930, 190]], [[1480, -10], [1520, 50], [1490, 95]], [[640, -10], [655, 46], [630, 92]]]) { c.beginPath(); p.forEach((v, i) => { const y = lerp(p[0][1], v[1], q), x = lerp(p[0][0], v[0], q); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); } }
  layer(c, l => stone(l, sx, sy, r, { rot: -.05 + .05 * g[1], notes: NOTES.map(n => [n[0] * 1.12, n[1] * 1.2 - (n[1] < 0 ? .28 : -.06), ...n.slice(2)]), words: [
    { t: '又搞砸了', x: -.12, y: -.10, s: .19, rot: -.05, a: seg(t, 1.15, 1.75) }, { t: '都是自己害的', x: .06, y: .13, s: .165, rot: .03, a: seg(t, 2.75, 3.45) }, { t: '怎麼這麼沒用', x: -.10, y: .35, s: .185, rot: -.03, a: seg(t, 4.35, 5.05) }] }),
    l => { const k = l.createLinearGradient(sx - r, 0, sx + r, 0); k.addColorStop(0, 'rgba(255,240,215,.20)'); k.addColorStop(.5, 'rgba(60,50,110,.08)'); k.addColorStop(1, 'rgba(36,30,76,.42)'); l.fillStyle = k; l.fillRect(-100, -500, 2200, 1800); });
  // 灰塵
  const R = rng(21); for (let i = 0; i < 46; i++) { const h = hit[i % 3], k = t - h - R() * .3, x = 560 + R() * 1300, v = 260 + R() * 420, q = 3 + R() * 7; if (k > 0 && k < 1.5) { c.globalAlpha = .75 * (1 - k / 1.5); ell(c, x, -10 + v * k + 200 * k * k, q, q * .8); c.fillStyle = '#cfcbe0'; c.fill(); } } c.globalAlpha = 1;
  // 床與阿哲
  c.fillStyle = 'rgba(48,42,78,.35)'; c.fillRect(-60, 1010, 860, 26); c.fillStyle = '#6d5160'; rr(c, -60, 620, 74, 420, 14); c.fill(); c.fillStyle = '#8a6a72'; rr(c, -40, 900, 830, 118, 14); c.fill();
  c.fillStyle = '#f2eef6'; rr(c, -40, 822, 820, 104, 30); c.fill(); c.fillStyle = '#d7d0e6'; rr(c, -40, 884, 820, 42, 20); c.fill(); c.fillStyle = '#ffffff'; rr(c, 6, 742, 210, 104, 44); c.fill(); c.fillStyle = 'rgba(150,140,190,.28)'; rr(c, 20, 806, 186, 34, 17); c.fill();
  c.fillStyle = '#5f74b8'; smooth(c, [[300, 836], [520, 806], [800, 812], [812, 900], [798, 1000], [560, 986], [330, 1000], [270, 910]]); c.fill(); c.fillStyle = '#4e61a2'; smooth(c, [[520, 880], [800, 850], [812, 930], [798, 1000], [560, 986]]); c.fill();
  const sq = .06 * g[0] + .07 * g[1] + .10 * g[2], jit = g[2] > .5 ? Math.sin(t * 34) * 1.4 : 0;
  c.fillStyle = 'rgba(40,40,90,.28)'; ell(c, 470, 866, 160, 22); c.fill();
  layer(c, l => sitter(l, { x: 470 + jit, y: 862, s: 1.52 - sq * .75, eyes: .5 * blink(t), gaze: [2 + 3 * g[2], 3], mouth: 'sad', brow: 1, drop: 26 * sq * 4, tilt: -.05 - .06 * g[2], breath: Math.sin(t * 2.4) * 3, talk: talk(t, 5.9, 7.5) }),
    l => { const k = l.createLinearGradient(260, 0, 700, 0); k.addColorStop(0, 'rgba(255,238,205,.16)'); k.addColorStop(.55, 'rgba(70,60,130,.10)'); k.addColorStop(1, 'rgba(46,40,100,.46)'); l.fillStyle = k; l.fillRect(-100, 0, 2200, 1300); });
  c.restore();
  fade(c, .30 * io(seg(t, 4.3, 6)), '34,26,70'); vignette(c, .35 + .35 * g[2]); fade(c, io(end));
}

// ---------- P13 床變成浮冰 ----------
const B = [[-430, 4], [-610, 180], [-700, 430], [-600, 760], [-440, 1080], [-190, 1400], [40, 1540], [240, 1390], [480, 1090], [650, 740], [710, 400], [570, 150], [410, 4]];
const N = { a: [-250, 230], b: [190, 180], c: [-340, 620], d: [60, 560], e: [400, 520], f: [-150, 980], g: [250, 940], h: [30, 1250] };
const BF = [[[B[0], B[12], N.b, N.a], .95], [[B[0], N.a, N.c, B[2], B[1]], .72], [[B[12], B[11], B[10], N.e, N.b], .60], [[N.a, N.b, N.d], .86], [[N.a, N.d, N.c], .70], [[N.b, N.e, N.d], .74], [[N.c, B[2], B[3], B[4], N.f], .50], [[N.c, N.d, N.f], .62], [[N.d, N.g, N.f], .54], [[N.d, N.e, N.g], .58], [[N.e, B[10], B[9], B[8], N.g], .38], [[N.f, B[4], B[5], N.h], .34], [[N.f, N.g, N.h], .44], [[N.g, B[8], B[7], N.h], .28], [[N.h, B[5], B[6], B[7]], .30]];
const mix = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)));
function s13(c, t) {
  const p = io(seg(t, 2.3, 6.8)), q = io(seg(t, 8.6, 11)), z = lerp(lerp(2.05, .54, p), 3.4, q * q), cx = lerp(0, 34, q), cy = lerp(lerp(-150, 606, p), 1330, q);
  c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-cx, -cy);
  c.fillStyle = vgrad(c, -900, 0, [[0, '#0d1236'], [.7, '#27306f'], [1, '#4a5aa0']]); c.fillRect(-2600, -1200, 5200, 1202);
  const R = rng(11); for (let i = 0; i < 240; i++) { const x = (R() - .5) * 4200, y = -30 - R() * 640; c.globalAlpha = .3 + .6 * Math.abs(Math.sin(t * 1.3 * R() + i)); ell(c, x, y, 1 + R() * 1.6, 1 + R() * 1.6); c.fillStyle = '#eef1ff'; c.fill(); } c.globalAlpha = 1;
  glow(c, 880, -190, 300, '255,238,196', .5); ell(c, 880, -190, 62, 62); c.fillStyle = '#ffeec4'; c.fill();
  c.fillStyle = vgrad(c, 0, 1900, [[0, '#2e9fc0'], [.12, '#1b6fa0'], [.4, '#0f3f7a'], [.72, '#091f52'], [1, '#050f30']]); c.fillRect(-2600, 0, 5200, 2600);
  for (let i = 0; i < 9; i++) { const x = -1700 + i * 420 + Math.sin(t * .5 + i) * 30; const g = vgrad(c, 0, 900, [[0, 'rgba(190,245,255,.16)'], [1, 'rgba(190,245,255,0)']]); c.fillStyle = g; poly(c, [[x, 0], [x + 120, 0], [x + 10, 900], [x - 230, 900]]); c.fill(); }
  // 冰山本體
  layer(c, l => { for (const [f, k] of BF) { const col = mix([36, 92, 156], [176, 228, 243], k), my = f.reduce((s, v) => s + v[1], 0) / f.length, dc = mix(col, [22, 52, 118], clamp((my - 250) / 1500)); poly(l, f); l.fillStyle = l.strokeStyle = `rgb(${dc})`; l.fill(); l.lineWidth = 1.5; l.stroke(); }
    l.strokeStyle = 'rgba(225,248,255,.30)'; l.lineWidth = 2.5; for (const [f] of BF) { poly(l, f); l.stroke(); } });
  const lamp = .75 + .25 * Math.sin(t * 2.6); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 34, 1330, 300 + 160 * q, '255,190,96', .75 * lamp * seg(t, 4, 6.5)); c.restore(); c.globalAlpha = seg(t, 4, 6.5); ell(c, 34, 1330, 15, 15); c.fillStyle = '#ffe9bd'; c.fill(); c.globalAlpha = 1;
  // 冰山的層次
  ['感受', '觀點', '期待', '渴望', '自我'].forEach((w, i) => { const y = [330, 545, 760, 975, 1185][i], a = io(seg(t, 3.5 + i * .62, 4.4 + i * .62)) * (1 - seg(t, 8.7, 9.6)); if (a <= 0) return; c.save(); c.globalAlpha = a * .95; c.font = `900 82px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(8,30,76,.45)'; c.fillText(w, 3, y + 5); c.fillStyle = '#f0fbff'; c.fillText(w, 0, y + (1 - a) * 18); c.restore(); });
  // 沉在水面附近的貼文
  const Q = rng(31); for (let i = 0; i < 26; i++) { const x = (Q() - .5) * 3300, y = 60 + Q() * 330 + Math.sin(t * .8 + i) * 9, s = .55 + Q() * .6; if (Math.abs(x) < 640) continue; c.save(); c.translate(x, y); c.rotate((Q() - .5) * .5 + Math.sin(t * .6 + i) * .05); c.scale(s, s); c.globalAlpha = .42 * (1 - y / 520); c.fillStyle = '#d9fbff'; rr(c, -60, -76, 120, 152, 12); c.fill(); c.fillStyle = '#3c9dc0'; rr(c, -48, -46, 96, 66, 6); c.fill(); ell(c, -40, -60, 8, 8); c.fill(); c.fillRect(-26, -64, 56, 7); c.fillRect(-48, 32, 92, 7); c.fillRect(-48, 47, 60, 7); c.restore(); }
  const U = rng(41); for (let i = 0; i < 60; i++) { const x = (U() - .5) * 2600, r = 2 + U() * 7, y = 1700 - ((U() * 1700 + t * (40 + U() * 60)) % 1690); c.globalAlpha = .35; ell(c, x + Math.sin(t + i) * 8, y, r, r); c.strokeStyle = '#d8f6ff'; c.lineWidth = 2; c.stroke(); } c.globalAlpha = 1;
  // 水面就是手機的光
  const wave = (x, k) => Math.sin(x * .012 + t * 1.6 + k) * 4 + Math.sin(x * .031 - t * 2.1 + k) * 2;
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = vgrad(c, -60, 70, [[0, 'rgba(120,230,255,0)'], [.46, 'rgba(150,240,255,.50)'], [1, 'rgba(120,230,255,0)']]); c.fillRect(-2600, -60, 5200, 130); c.restore();
  for (const [k, w, a] of [[0, 7, .95], [2, 3, .55]]) { c.strokeStyle = `rgba(222,252,255,${a})`; c.lineWidth = w; c.beginPath(); for (let x = -2600; x <= 2600; x += 24) { const y = wave(x, k) + k * 7; x === -2600 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
  // 浮冰、床、阿哲
  const bob = Math.sin(t * 1.5) * 4; c.save(); c.translate(0, bob); c.rotate(Math.sin(t * 1.1) * .008);
  poly(c, [[-440, 10], [-392, -44], [-170, -66], [190, -62], [398, -38], [420, 10]]); c.fillStyle = '#dff4fc'; c.fill(); poly(c, [[40, 10], [80, -64], [190, -62], [398, -38], [420, 10]]); c.fillStyle = '#a9d2ea'; c.fill(); poly(c, [[-440, 10], [-392, -44], [-250, -20], [-210, 10]]); c.fillStyle = '#c3e4f3'; c.fill();
  layer(c, l => {
    l.fillStyle = '#6d5160'; rr(l, -262, -240, 32, 186, 8); l.fill(); l.fillStyle = '#8a6a72'; rr(l, -250, -100, 480, 40, 8); l.fill(); l.fillStyle = '#f2eef6'; rr(l, -240, -132, 468, 44, 16); l.fill(); l.fillStyle = '#fff'; rr(l, -226, -168, 104, 48, 20); l.fill();
    sitter(l, { x: 6, y: -124, s: .64, hold: 'phone', eyes: .5 * blink(t, 1), gaze: [0, lerp(7, 11, p)], tilt: .02 + .05 * p, drop: 10, breath: Math.sin(t * 2) * 3, talk: talk(t, .7, 2.3) });
    l.fillStyle = '#5f74b8'; smooth(l, [[-120, -132], [-40, -142], [120, -140], [236, -132], [244, -92], [232, -56], [90, -64], [-60, -58], [-140, -88]]); l.fill(); l.fillStyle = '#4e61a2'; smooth(l, [[70, -128], [236, -132], [244, -92], [232, -56], [96, -64]]); l.fill();
  }, l => { l.fillStyle = 'rgba(24,30,96,.46)'; l.fillRect(-900, -900, 1800, 1000); const g = l.createRadialGradient(6, -206, 24, 6, -206, 128); g.addColorStop(0, 'rgba(150,232,255,.50)'); g.addColorStop(.5, 'rgba(120,214,255,.24)'); g.addColorStop(1, 'rgba(120,220,255,0)'); l.fillStyle = g; l.fillRect(-900, -900, 1800, 1000); });
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 6, -196, 230, '110,214,255', .15 + .02 * Math.sin(t * 9)); c.restore(); c.restore();
  c.restore(); vignette(c, .42, '4,8,30'); fade(c, 1 - seg(t, 0, .6)); fade(c, io(seg(t, 10.2, 11)), '255,214,150');
}

// ---------- P17 最底下的自己 ----------
function s17(c, t) {
  const fall = out(seg(t, .3, 3.5)), put = io(seg(t, 6.7, 7.9)), warm = .55 + .25 * io(seg(t, 3.4, 5)) + .5 * io(seg(t, 7.4, 9.4)), gx = 1130, gy = 690, pul = 1 + .03 * Math.sin(t * 2.4);
  const z = lerp(1.0, 1.10, io(seg(t, 3, 11))); c.save(); c.translate(W / 2, 600); c.scale(z, z); c.translate(-W / 2, -600);
  const bg = c.createRadialGradient(gx, gy, 60, gx, gy, 1350); const wk = clamp(warm / 1.3); bg.addColorStop(0, `rgb(${mix([48, 92, 152], [232, 158, 96], wk)})`); bg.addColorStop(.16, `rgb(${mix([40, 82, 144], [176, 112, 104], wk)})`); bg.addColorStop(.36, `rgb(${mix([26, 64, 126], [84, 72, 128], wk)})`); bg.addColorStop(.62, '#122f68'); bg.addColorStop(1, '#071235'); c.fillStyle = bg; c.fillRect(-100, -100, W + 200, H + 200);
  const wall = (p, k, a) => { poly(c, p); c.fillStyle = k; c.fill(); if (a) { c.strokeStyle = `rgba(190,232,255,${a})`; c.lineWidth = 2.5; c.stroke(); } };
  wall([[-100, -100], [560, -100], [430, 210], [300, 480], [340, 760], [180, 1200], [-100, 1200]], '#123067', .10); wall([[-100, -100], [400, -100], [300, 180], [130, 420], [200, 760], [60, 1200], [-100, 1200]], '#0d2352', .14); wall([[130, 420], [300, 180], [430, 210], [300, 480]], '#1d4484', .16); wall([[130, 420], [300, 480], [340, 760], [200, 760]], '#173a76', .14);
  wall([[2020, -100], [1420, -100], [1560, 200], [1690, 430], [1620, 760], [1790, 1200], [2020, 1200]], '#15366f', .10); wall([[2020, -100], [1640, -100], [1740, 170], [1850, 430], [1770, 760], [1880, 1200], [2020, 1200]], '#0f2857', .14); wall([[1560, 200], [1740, 170], [1850, 430], [1690, 430]], '#24508f', .18); wall([[1690, 430], [1850, 430], [1770, 760], [1620, 760]], '#1b437f', .14);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, gx, gy, 560 * (.7 + warm * .45) * pul, '255,150,60', .30 * warm); c.restore();
  // 冰台
  wall([[-100, 930], [260, 880], [620, 862], [1000, 850], [1460, 866], [1760, 900], [2020, 940], [2020, 1200], [-100, 1200]], '#3f78b2'); wall([[-100, 930], [260, 880], [620, 862], [700, 940], [420, 1200], [-100, 1200]], '#2b5a97'); wall([[1460, 866], [1760, 900], [2020, 940], [2020, 1200], [1560, 1200], [1380, 960]], '#28548f'); wall([[620, 862], [1000, 850], [1460, 866], [1380, 960], [700, 940]], '#6ea6d2');
  c.save(); c.globalCompositeOperation = 'lighter'; c.translate(gx, 905); c.scale(1, .16); glow(c, 0, 0, 620, '255,190,110', .75 * warm); c.restore();
  const V = rng(61); for (let i = 0; i < 60; i++) { const x = gx + (V() - .5) * 1300, y = 900 - ((V() * 900 + t * (14 + V() * 34)) % 900), r = 1.5 + V() * 3.6; c.globalAlpha = clamp(warm * .7 * Math.abs(Math.sin(t * .9 + i))); ell(c, x + Math.sin(t * .7 + i) * 14, y, r, r); c.fillStyle = '#ffdfa6'; c.fill(); } c.globalAlpha = 1;
  const bx = lerp(640, 760, fall), by = lerp(-260, 892, fall), air = 1 - seg(t, 2.7, 3.5);
  for (let i = 0; i < 16; i++) { const k = t - .35 - i * .17, u = V(), w = V(); if (k > 0 && k < 2) { c.globalAlpha = .6 * (1 - k / 2); ell(c, bx + (u - .5) * 230, by - 380 - k * 210, 5 + w * 9, 5 + w * 9); c.strokeStyle = '#d8f6ff'; c.lineWidth = 3; c.stroke(); } } c.globalAlpha = 1;
  // 長大的阿哲
  const near = seg(t, 3.2, 3.8); c.fillStyle = `rgba(14,34,84,${.45 * near})`; ell(c, bx - 14, 898, 176, 22); c.fill();
  const calm = io(seg(t, 8.6, 9.3));
  layer(c, l => sitter(l, { x: bx, y: by + Math.sin(t * 1.6) * 6 * air, s: 1.36, rot: Math.sin(t * 1.5) * .12 * air, eyes: calm > .5 ? 0 : lerp(.55, .8, near) * blink(t, .4), happy: calm > .5, gaze: [8 * near, 3], tilt: .10 * near, float: air, mouth: t > 8.3 ? 'smile' : 'flat', breath: Math.sin(t * 2) * 3, rel: 0 }),
    l => { l.fillStyle = `rgba(20,40,118,${.52 - .2 * clamp(warm - .5)})`; l.fillRect(-200, -900, 2400, 2300); const g = l.createLinearGradient(bx - 190, 0, bx + 210, 0); g.addColorStop(.35, 'rgba(255,186,104,0)'); g.addColorStop(1, `rgba(255,192,112,${clamp(.5 * warm + .1) * near})`); l.fillStyle = g; l.fillRect(-200, -900, 2400, 2300); });
  // 小時候的阿哲與小石頭
  c.fillStyle = 'rgba(30,56,110,.45)'; ell(c, gx, 898, 140, 19); c.fill();
  const look = near * -7, tk = talk(t, 4.1, 5.7) || talk(t, 7.1, 8.9);
  layer(c, l => {
    sitter(l, { x: gx, y: 892, s: 1.04, child: true, hold: put > .02 ? 'none' : 'stone', rel: put * .75, eyes: calm > .5 && t > 9.4 ? 0 : .95 * blink(t, 2), happy: true, gaze: [look, near ? -2 : 5], tilt: -.10 * near + (1 - near) * .02, mouth: 'smile', breath: Math.sin(t * 2.3) * 3, talk: tk });
    if (put > .02) stone(l, lerp(gx, gx + 212, put), lerp(815, 848, put) - Math.sin(put * Math.PI) * 58, 48, { seed: 3, rot: .1 + put * .7 });
  }, l => { const g = l.createRadialGradient(gx, gy, 20, gx, gy, 420); g.addColorStop(0, 'rgba(255,214,140,.30)'); g.addColorStop(1, 'rgba(255,160,90,.10)'); l.fillStyle = g; l.fillRect(400, 300, 1400, 900); });
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, gx, gy, 330 * pul, '255,200,120', .20 * warm); c.restore();
  c.restore(); vignette(c, .5, '3,8,34'); fade(c, 1 - io(seg(t, 0, .9)), '255,214,150'); fade(c, io(seg(t, 10.2, 11)));
}

const SHOTS = [
  { id: '片頭', dur: 4, draw: sTitle, subs: [] },
  { id: 'P11', dur: 9, draw: s11, still: 6.9, subs: [[5.8, 7.9, '阿哲', '我怎麼連睡覺都做不好。']] },
  { id: 'P13', dur: 11, draw: s13, still: 7.9, subs: [[.6, 2.6, '阿哲', '三點的時候，我都在想什麼？'], [6.7, 8.7, '阿哲', '我好像從來沒有往下看過。', 470]] },
  { id: 'P17', dur: 11, draw: s17, still: 8.7, subs: [[4, 6, '小時候的阿哲', '你今天也推了很久吧。'], [7, 9.4, '小時候的阿哲', '事情沒做完，也可以睡。']] }];
let LIST = SHOTS;
const total = () => LIST.reduce((s, x) => s + x.dur, 0);
function render(c, time, k = 1, subs = true) {
  if (time >= 2000) return renderStyle(c, Math.floor((time - 2000) / 10), (time - 2000) % 10, subs);
  if (time >= 1000) return renderConcept(c, time - 1000, k, subs);
  let t = clamp(time, 0, total() - 1e-6), i = 0; while (t >= LIST[i].dur) t -= LIST[i++].dur;
  const s = LIST[i]; c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; s.draw(c, t); c.setTransform(k, 0, 0, k, 0, 0); if (s.dip) fade(c, Math.max(1 - seg(t, 0, .22), seg(t, s.dur - .22, s.dur))); grain(c, time);
  if (subs) for (const [a, b, w, x, cx] of s.subs) subtitle(c, w, x, cx, Math.min(seg(t, a, a + .25), 1 - seg(t, b - .25, b)));
}
