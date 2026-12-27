'use strict';
// 四個劇本版本的概念圖。render() 的時間給 1000、1001、1002、1003 就會畫出來。
const GOAL = [[-.30, -.24, -.10, '#ffe08a', '11 點睡', .62, .15], [.22, .20, .10, '#a9d3f5', '7 點起', .54, .15]];

function pusher(c, o) {
  const T = o.top || '#dd9b3b', T2 = o.top2 || '#b3742a', w = o.w || .6;
  c.save(); c.translate(o.x, o.y); c.rotate(o.ang || 0); c.scale((o.flip ? -1 : 1) * o.s, o.s); c.lineCap = 'round'; c.lineJoin = 'round';
  const leg = (p, k) => { const fx = -78 + Math.cos(p) * 46, fy = -Math.max(0, Math.sin(p)) * 20 - 8; c.strokeStyle = k; c.lineWidth = 30; c.beginPath(); c.moveTo(-30, -96); c.quadraticCurveTo((fx - 30) / 2 + 26, (fy - 96) / 2, fx, fy); c.stroke(); ell(c, fx + 12, fy + 1, 22, 9); c.fillStyle = '#ece7dc'; c.fill(); };
  leg(w + Math.PI, '#343c60'); leg(w, '#465078');
  c.strokeStyle = T; c.lineWidth = 62; c.beginPath(); c.moveTo(-28, -104); c.lineTo(18, -176); c.stroke();
  c.strokeStyle = T2; c.lineWidth = 27; c.beginPath(); c.moveTo(22, -178); c.quadraticCurveTo(34, -128, 72, -140); c.stroke(); ell(c, 76, -141, 13, 13); c.fillStyle = '#f1caa9'; c.fill();
  ell(c, 38, -232, 40, 42); c.fillStyle = '#f1caa9'; c.fill();
  smooth(c, [[-12, -214], [-14, -264], [18, -292], [62, -284], [78, -254], [52, -254], [40, -238], [26, -214]]); c.fillStyle = '#2d2839'; c.fill();
  c.strokeStyle = '#2d2839'; c.lineWidth = 7; c.beginPath(); c.moveTo(22, -286); c.quadraticCurveTo(14, -308, -4, -312); c.stroke();
  c.lineWidth = 4; if (o.eye) { ell(c, 62, -230, 4.6, 7.4 * o.eye); c.fillStyle = '#2d2839'; c.fill(); c.beginPath(); c.moveTo(52, -246 + (o.brow || 0) * 2); c.lineTo(70, -245 + (o.brow || 0) * 7); c.stroke(); } else { c.beginPath(); c.moveTo(56, -230); c.lineTo(70, -227); c.stroke(); }
  if (o.talk > .15) { ell(c, 66, -207, 6, 2 + 6 * o.talk); c.fillStyle = '#8a4a48'; c.fill(); } else { c.strokeStyle = '#8d5648'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(58, -206); if (o.smile) c.quadraticCurveTo(66, -200, 73, -209); else c.lineTo(70, -208); c.stroke(); }
  c.restore();
}
function stars(c, n, h, seed = 5) { const R = rng(seed); for (let i = 0; i < n; i++) { c.globalAlpha = .3 + .6 * R(); const r = .8 + R() * 2; ell(c, R() * W, R() * h, r, r); c.fillStyle = '#e8ecff'; c.fill(); } c.globalAlpha = 1; }
function moon(c, x, y, r) { glow(c, x, y, r * 3.4, '255,236,190', .5); ell(c, x, y, r, r); c.fillStyle = '#ffeec4'; c.fill(); }
const facets = (c, list) => { for (const [p, k] of list) { poly(c, p); c.fillStyle = c.strokeStyle = k; c.fill(); c.lineWidth = 2; c.stroke(); } };

// 一、山就是冰山
function cLoop(c) {
  c.fillStyle = vgrad(c, 0, 520, [[0, '#10163f'], [1, '#4a4f97']]); c.fillRect(0, 0, W, 520); stars(c, 110, 460); moon(c, 1640, 150, 70);
  c.fillStyle = vgrad(c, 520, H, [[0, '#2488ac'], [.35, '#14578c'], [1, '#071b4a']]); c.fillRect(0, 520, W, 560);
  const P = [1010, 96], L = [420, 520], Rr = [1530, 520], m = [1080, 300], q = [900, 520];
  facets(c, [[[L, P, m, q], '#d3ecf7'], [[P, Rr, [1240, 520], m], '#8fbcdc'], [[m, [1240, 520], q], '#b3d8ec']]);
  facets(c, [[[L, q, [820, 760], [420, 800], [300, 640]], '#6fb2d2'], [[q, [1240, 520], [1120, 780], [820, 760]], '#86c3dc'], [[[1240, 520], Rr, [1680, 660], [1520, 830], [1120, 780]], '#4f8fbd'], [[[420, 800], [820, 760], [780, 1080], [560, 1080]], '#3f7cae'], [[[820, 760], [1120, 780], [1150, 1080], [780, 1080]], '#4a8aba'], [[[1120, 780], [1520, 830], [1380, 1080], [1150, 1080]], '#2f659c']]);
  c.fillStyle = 'rgba(200,248,255,.30)'; c.fillRect(0, 512, W, 26); c.fillStyle = '#d8fbff'; c.fillRect(0, 517, W, 5);
  // 沉在水裡的舊石頭
  [[250, 960, 66, '第 1 天', -.3], [400, 860, 58, '第 11 天', .2], [1000, 856, 74, '第 21 天', -.12], [1590, 985, 62, '第 15 天', .25], [1790, 930, 54, '第 2 天', -.2]].forEach(([x, y, r, s, a]) => layer(c, l => stone(l, x, y, r, { rot: a, notes: [[0, .02, -a * .6, '#d9e6ee', s, 1.05, .27]] }), l => { l.fillStyle = 'rgba(16,64,120,.45)'; l.fillRect(-200, -200, 2400, 1600); }));
  // 山頂的牌子與刻度
  c.strokeStyle = '#6d5160'; c.lineWidth = 9; c.beginPath(); c.moveTo(1014, 100); c.lineTo(1014, 22); c.stroke(); c.fillStyle = '#ffe08a'; rr(c, 1012, 14, 190, 56, 8); c.fill(); c.fillStyle = '#3a3450'; c.font = `700 34px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('正常作息', 1107, 43);
  const ang = Math.atan2(P[1] - L[1], P[0] - L[0]), at = d => [L[0] + Math.cos(ang) * d, L[1] + Math.sin(ang) * d], a = at(330), b = at(462);
  layer(c, l => { l.save(); l.translate(...b); l.rotate(ang); stone(l, 0, -86, 92, { rot: .25, notes: GOAL.map(n => [n[0], n[1], n[2] + .35, ...n.slice(3)]) }); l.restore(); pusher(l, { x: a[0], y: a[1], ang, s: .72 }); }, l => { l.fillStyle = 'rgba(34,40,110,.28)'; l.fillRect(-200, -200, 2400, 1600); });
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff6df'; c.font = `900 104px ${SERIF}`; c.fillText('第 22 天', 90, 170); c.font = `500 34px ${SANS}`; c.fillStyle = '#c9ccf2'; c.fillText('調整作息，重新開始', 96, 226);
}

// 二、白天的阿哲和半夜的阿哲
function cTwo(c) {
  c.fillStyle = vgrad(c, 0, 900, [[0, '#8fc6ea'], [.7, '#fbe3b4'], [1, '#f8cf96']]); c.fillRect(0, 0, W / 2, H); c.fillStyle = vgrad(c, 0, 900, [[0, '#0d1238'], [1, '#3d3f86']]); c.fillRect(W / 2, 0, W / 2, H);
  c.save(); c.beginPath(); c.rect(W / 2, 0, W / 2, H); c.clip(); stars(c, 170, 760, 8); moon(c, 1640, 210, 84); c.restore();
  c.save(); c.beginPath(); c.rect(0, 0, W / 2, H); c.clip(); glow(c, 270, 220, 330, '255,246,200', .8); ell(c, 270, 220, 88, 88); c.fillStyle = '#fff3c0'; c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; for (const [x, y, k] of [[560, 170, 1], [130, 420, .8]]) { ell(c, x, y, 86 * k, 26 * k); c.fill(); ell(c, x + 34 * k, y - 22 * k, 50 * k, 30 * k); c.fill(); } c.restore();
  const P = [960, 470], A = [40, 1010], Z = [1880, 1010];
  c.fillStyle = vgrad(c, 470, H, [[0, '#b98f79'], [1, '#8e6a66']]); poly(c, [P, [960, 1080], [0, 1080], [0, 1034], A]); c.fill(); c.fillStyle = vgrad(c, 470, H, [[0, '#2f2d63'], [1, '#191838']]); poly(c, [P, [960, 1080], [1920, 1080], [1920, 1034], Z]); c.fill();
  const a1 = Math.atan2(P[1] - A[1], P[0] - A[0]), r = 165;
  c.fillStyle = 'rgba(30,24,50,.25)'; ell(c, 960, 474, 120, 16); c.fill();
  layer(c, l => stone(l, 960, 330, r, { rot: 0, notes: GOAL }), l => { const g = l.createLinearGradient(960 - r, 0, 960 + r, 0); g.addColorStop(.3, 'rgba(255,226,170,.22)'); g.addColorStop(.62, 'rgba(24,24,84,.50)'); l.fillStyle = g; l.fillRect(0, 0, W, H); });
  const D = 262, D2 = 236, p1 = [P[0] - Math.cos(a1) * D, P[1] - Math.sin(a1) * D], p2 = [P[0] + Math.cos(a1) * D2, P[1] - Math.sin(a1) * D2];
  layer(c, l => pusher(l, { x: p1[0], y: p1[1], ang: a1 * .55, s: 1.12 }));
  layer(c, l => pusher(l, { x: p2[0], y: p2[1], ang: -a1 * .55, s: 1.12, flip: true, top: '#6b63c4', top2: '#4b4497', w: .9 }), l => { l.fillStyle = 'rgba(18,20,82,.34)'; l.fillRect(0, 0, W, H); });
  c.font = `700 40px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [x, y, s, k, f] of [[330, 610, '白天的阿哲', '#ffffff', '#7a5148'], [1590, 610, '半夜的阿哲', '#3b3787', '#e8e6ff']]) { rr(c, x - 140, y - 36, 280, 72, 36); c.fillStyle = k; c.fill(); c.fillStyle = f; c.fillText(s, x, y + 1); }
}

// 三、薛西弗斯本人來了
function cGuest(c) {
  c.fillStyle = vgrad(c, 0, 850, [[0, '#262a5e'], [1, '#444784']]); c.fillRect(0, 0, W, 860); c.fillStyle = '#2f2b55'; c.fillRect(0, 850, W, 240); c.fillStyle = '#4b4780'; c.fillRect(0, 842, W, 14);
  c.fillStyle = '#6c69a4'; rr(c, 760, 96, 400, 330, 10); c.fill(); c.fillStyle = vgrad(c, 118, 404, [[0, '#0e1440'], [1, '#2d3478']]); c.fillRect(782, 118, 356, 286); c.save(); c.beginPath(); c.rect(782, 118, 356, 286); c.clip(); stars(c, 260, 420, 14); moon(c, 1050, 200, 36); c.restore(); c.fillStyle = '#6c69a4'; c.fillRect(953, 118, 14, 286); c.fillRect(782, 254, 356, 14); c.fillRect(744, 420, 432, 18);
  c.fillStyle = '#ffd48a'; c.font = `700 62px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; rr(c, 96, 190, 250, 104, 14); c.fillStyle = '#15173a'; c.fill(); c.fillStyle = '#ff9d6b'; c.fillText('03:00', 221, 244);
  // 門與地上的刮痕
  c.fillStyle = '#5a4567'; c.fillRect(1650, 210, 270, 640); c.fillStyle = '#f2b877'; poly(c, [[1690, 240], [1920, 240], [1920, 850], [1690, 850]]); c.fill(); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 1800, 560, 620, '255,190,110', .34); c.restore();
  c.strokeStyle = 'rgba(20,18,48,.5)'; c.lineWidth = 6; for (const y of [912, 940, 966]) { c.beginPath(); c.moveTo(1920, y - 14); c.quadraticCurveTo(1650, y - 6, 1500, y); c.stroke(); }
  // 床
  c.fillStyle = '#6d5160'; rr(c, -60, 620, 74, 420, 14); c.fill(); c.fillStyle = '#8a6a72'; rr(c, -40, 900, 830, 118, 14); c.fill(); c.fillStyle = '#c9c4e2'; rr(c, -40, 822, 820, 104, 30); c.fill(); c.fillStyle = '#dedaf0'; rr(c, 6, 742, 210, 104, 44); c.fill(); c.fillStyle = '#4e61a2'; smooth(c, [[300, 836], [520, 806], [800, 812], [812, 900], [798, 1000], [560, 986], [330, 1000], [270, 910]]); c.fill();
  layer(c, l => sitter(l, { x: 500, y: 862, s: 1.46, hold: 'phone', eyes: 1, gaze: [8, -2], tilt: .06, mouth: 'flat', talk: .45, float: .6 }), l => { const g = l.createLinearGradient(300, 0, 720, 0); g.addColorStop(0, 'rgba(30,32,96,.50)'); g.addColorStop(1, 'rgba(255,190,120,.10)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
  // 薛西弗斯坐在自己的石頭上
  c.fillStyle = 'rgba(16,14,44,.45)'; ell(c, 1330, 1006, 250, 30); c.fill();
  layer(c, l => { stone(l, 1330, 850, 196, { rot: -.12, seed: 13 });
    sitter(l, { x: 1330, y: 716, s: 1.42, eyes: .8, gaze: [-8, 1], tilt: -.08, mouth: 'smile', beard: true, nocow: true, pal: { hair: '#8b7f86', hair2: '#aaa0a8', top: '#f3ead8', top2: '#cdbfa6', leg: '#f3ead8', leg2: '#dccfb8', sock: '#c98f63', skin: '#d9a57c', skin2: '#b98058' } });
    l.strokeStyle = '#d8b24a'; l.lineWidth = 9; l.beginPath(); l.moveTo(1238, 318); l.quadraticCurveTo(1310, 268, 1402, 296); l.stroke(); for (const [x, y, a] of [[1246, 308, -.9], [1276, 290, -.6], [1310, 281, -.2], [1346, 281, .2], [1380, 288, .5]]) { ell(l, x, y - 8, 7, 17, a); l.fillStyle = '#9fb45c'; l.fill(); } },
    l => { const g = l.createLinearGradient(1130, 0, 1560, 0); g.addColorStop(0, 'rgba(34,34,100,.36)'); g.addColorStop(1, 'rgba(255,196,120,.24)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
}

// 四、石頭的視角
function cStone(c) {
  c.fillStyle = vgrad(c, 0, 900, [[0, '#121743'], [.6, '#3c3c80'], [1, '#7a5f97']]); c.fillRect(0, 0, W, H); stars(c, 170, 620, 23); moon(c, 330, 230, 92);
  c.fillStyle = '#2c2c62'; c.beginPath(); c.moveTo(0, 860); c.quadraticCurveTo(700, 650, 1200, 600); c.quadraticCurveTo(1640, 540, 1920, 330); c.lineTo(1920, 1080); c.lineTo(0, 1080); c.fill();
  c.fillStyle = vgrad(c, 620, 1080, [[0, '#2a2757'], [1, '#141230']]); c.beginPath(); c.moveTo(0, 1010); c.lineTo(560, 900); c.lineTo(1420, 880); c.lineTo(1920, 690); c.lineTo(1920, 1080); c.lineTo(0, 1080); c.fill(); c.strokeStyle = 'rgba(255,232,186,.35)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 1010); c.lineTo(560, 900); c.lineTo(1420, 880); c.lineTo(1920, 690); c.stroke();
  // 之前每次停下的位置
  c.fillStyle = 'rgba(255,232,186,.75)'; c.font = `500 26px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; for (const [x, y, s] of [[150, 980, '第 1 天'], [330, 945, '第 11 天'], [510, 910, '第 15 天']]) { c.fillRect(x - 2, y - 34, 4, 34); c.fillText(s, x, y - 46); }
  c.fillStyle = 'rgba(12,10,34,.45)'; ell(c, 1130, 892, 400, 26); c.fill();
  layer(c, l => { stone(l, 1190, 640, 272, { rot: .06, notes: [[.46, -.50, .14, '#ffe08a', '11 點睡', .44, .11], [.52, .44, -.08, '#a9d3f5', '7 點起', .38, .11]] });
    for (const s of [-1, 1]) { const x = 1170 + s * 62; l.save(); l.beginPath(); l.rect(x - 40, 580, 80, 60); l.clip(); ell(l, x, 590, 27, 31); l.fillStyle = '#f6f2ff'; l.fill(); ell(l, x - 9, 602, 14, 17); l.fillStyle = '#332d4c'; l.fill(); ell(l, x - 4, 595, 4.5, 5); l.fillStyle = '#fff'; l.fill(); l.restore(); l.strokeStyle = '#3b3554'; l.lineWidth = 7; l.lineCap = 'round'; l.beginPath(); l.moveTo(x - 30, 583); l.quadraticCurveTo(x, 574, x + 30, 583); l.stroke(); }
    l.strokeStyle = '#3b3554'; l.lineWidth = 8; l.lineCap = 'round'; l.beginPath(); l.moveTo(1132, 668); l.quadraticCurveTo(1168, 690, 1206, 666); l.stroke(); },
    l => { const g = l.createLinearGradient(900, 0, 1480, 0); g.addColorStop(0, 'rgba(255,236,196,.14)'); g.addColorStop(1, 'rgba(24,22,80,.42)'); l.fillStyle = g; l.fillRect(0, 0, W, H); });
  layer(c, l => sitter(l, { x: 850, y: 892, s: 1.18, rot: .10, eyes: 0, tilt: .20, mouth: 'flat', rel: .3 }), l => { l.fillStyle = 'rgba(30,30,96,.32)'; l.fillRect(0, 0, W, H); });
  c.fillStyle = 'rgba(232,236,255,.85)'; for (const [x, y, k] of [[760, 470, 40], [706, 410, 54], [640, 336, 70]]) { c.font = `900 ${k}px ${SERIF}`; c.fillText('z', x, y); }
}

// 晚睡的後果：早八
function cClass(c, t = 9) {
  const q = (t % 2.6) / 2.6, nod = q < .85 ? q / .85 : 1 - (q - .85) / .15;
  c.fillStyle = vgrad(c, 0, 760, [[0, '#d9d2c4'], [1, '#efe2c8']]); c.fillRect(0, 0, W, H);
  for (const x of [1180, 1560]) { c.fillStyle = '#f7f3ea'; rr(c, x, 70, 320, 380, 8); c.fill(); c.fillStyle = vgrad(c, 90, 430, [[0, '#a9d4ef'], [1, '#fdf0cf']]); c.fillRect(x + 18, 88, 284, 344); c.fillStyle = '#f7f3ea'; c.fillRect(x + 154, 88, 12, 344); }
  c.fillStyle = 'rgba(255,246,214,.35)'; poly(c, [[1198, 432], [1862, 432], [1500, 1080], [600, 1080]]); c.fill();
  // 後排同學
  c.save(); c.filter = 'blur(5px)'; for (const [x, k, h] of [[330, '#7f9bb8', '#4d4350'], [640, '#b98b86', '#6a5346'], [1290, '#8bab93', '#3f3a4a'], [1600, '#a795bd', '#5b4a44']]) { smooth(c, [[x - 96, 760], [x - 88, 590], [x - 36, 548], [x + 36, 548], [x + 88, 590], [x + 96, 760]]); c.fillStyle = k; c.fill(); ell(c, x, 488, 56, 60); c.fillStyle = '#ecc6a6'; c.fill(); c.beginPath(); c.ellipse(x, 470, 62, 58, 0, Math.PI * .95, Math.PI * 2.05); c.fillStyle = h; c.fill(); c.fillStyle = '#c8a985'; rr(c, x - 160, 690, 320, 28, 6); c.fill(); } c.restore();
  // 老師的話，越靠近他越糊
  const say = [...'所以這個公式的重點在於先求出特徵值再代回去']; c.textAlign = 'center'; c.textBaseline = 'middle';
  say.forEach((ch, i) => { const on = seg(t, i * .2, i * .2 + .35); if (!on) return; const k = i / (say.length - 1), x = 110 + k * 1700 - (1 - on) * 60, y = 250 + Math.sin(k * 9 + (t - 9) * 1.4) * 34, b = k < .12 ? k * 20 : 3 + k * 15; c.save(); c.filter = `blur(${b}px)`; c.globalAlpha = (.92 - k * .35) * on; c.translate(x, y); c.rotate(Math.sin(i * 2.3) * .28 * k); c.font = `900 ${76 + 12 * Math.sin(i)}px ${SERIF}`; c.fillStyle = '#4d4468'; c.fillText(ch, 0, 0); c.restore(); });
  c.save(); c.font = `900 80px ${SERIF}`; c.fillStyle = '#c8452f'; c.globalAlpha = seg(t, 3.4, 3.6); c.translate(1330, 226); c.rotate(-.05); c.scale(2 - back(seg(t, 3.4, 3.8)), 2 - back(seg(t, 3.4, 3.8))); c.fillText('會考', 0, 0); c.restore();
  // 阿哲與課桌
  layer(c, l => sitter(l, { x: 900, y: 1046, s: 1.86, eyes: .34 - .24 * nod, gaze: [-2, 5], tilt: .08 + .16 * nod, drop: 4 + 16 * nod, mouth: 'flat', breath: Math.sin(t * 2) * 2 }), l => { const g = l.createLinearGradient(700, 0, 1150, 0); g.addColorStop(0, 'rgba(60,50,110,.24)'); g.addColorStop(1, 'rgba(255,232,180,.22)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
  c.fillStyle = '#b98d63'; poly(c, [[380, 880], [1500, 880], [1640, 1080], [240, 1080]]); c.fill(); c.fillStyle = '#d3a878'; poly(c, [[390, 868], [1490, 868], [1512, 896], [368, 896]]); c.fill();
  c.fillStyle = '#fbf8ef'; poly(c, [[600, 902], [1110, 902], [1160, 1010], [560, 1010]]); c.fill(); c.strokeStyle = '#5a5474'; c.lineWidth = 5; c.lineCap = 'round'; for (const [y, n] of [[922, 14], [944, 9]]) { c.beginPath(); for (let i = 0; i <= n; i++) { const x = 630 + i * 30, v = y + (i % 2 ? -5 : 5); i ? c.lineTo(x, v) : c.moveTo(x, v); } c.stroke(); } c.beginPath(); c.moveTo(612, 968); c.quadraticCurveTo(740, 950, 800, 976); c.quadraticCurveTo(900, 1010, 1080, 1130); c.stroke();
  c.fillStyle = '#f3efe6'; rr(c, 1240, 800, 84, 108, 12); c.fill(); c.strokeStyle = '#f3efe6'; c.lineWidth = 12; ell(c, 1330, 850, 24, 28); c.stroke(); c.fillStyle = '#6b4a3a'; ell(c, 1282, 804, 36, 9); c.fill();
}
// 晚睡的後果：下午兩點
function cLate(c, t = 9) {
  c.fillStyle = vgrad(c, 0, 860, [[0, '#c98f7c'], [1, '#e9bd92']]); c.fillRect(0, 0, W, 870); c.fillStyle = '#7f5560'; c.fillRect(0, 860, W, 220); c.fillStyle = '#9a6a6d'; c.fillRect(0, 850, W, 16);
  c.fillStyle = '#f6e6d2'; rr(c, 830, 90, 460, 380, 10); c.fill(); c.fillStyle = vgrad(c, 112, 448, [[0, '#f7c26b'], [1, '#fff0c9']]); c.fillRect(854, 114, 412, 332); glow(c, 1130, 230, 170, '255,250,220', .95); ell(c, 1130, 230, 46, 46); c.fillStyle = '#fffbe6'; c.fill(); c.fillStyle = '#f6e6d2'; c.fillRect(1053, 114, 14, 332); c.fillRect(854, 272, 412, 14); c.fillRect(812, 464, 496, 20);
  c.fillStyle = 'rgba(255,238,184,.38)'; poly(c, [[854, 470], [1266, 470], [820, 1080], [60, 1080]]); c.fill();
  c.fillStyle = '#6d5160'; rr(c, -60, 620, 74, 420, 14); c.fill(); c.fillStyle = '#8a6a72'; rr(c, -40, 900, 830, 118, 14); c.fill(); c.fillStyle = '#fbf1e4'; rr(c, -40, 822, 820, 104, 30); c.fill(); c.fillStyle = '#fffaf0'; rr(c, 6, 742, 210, 104, 44); c.fill(); c.fillStyle = '#6d7cbc'; smooth(c, [[300, 836], [520, 806], [800, 812], [812, 900], [798, 1000], [560, 986], [330, 1000], [270, 910]]); c.fill();
  layer(c, l => sitter(l, { x: 500, y: 862, s: 1.5, hold: 'phone', eyes: t < .5 ? .05 : 1.05 * blink(t, .9), gaze: [6, 1], tilt: .04, mouth: 'sad', brow: 1, float: 1.6, breath: Math.sin(t * 3) * 3, talk: talk(t, 3.4, 5.6) }), l => { const g = l.createLinearGradient(300, 0, 760, 0); g.addColorStop(0, 'rgba(110,54,80,.30)'); g.addColorStop(1, 'rgba(255,226,150,.22)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
  for (const [x, y, w, s, at] of [[92, 96, 330, '未接來電 3 通', .6], [196, 196, 520, '早上期末考你怎麼沒來？', 1.5]]) { if (t < at) continue; const z = back(seg(t, at, at + .35)); c.save(); c.translate(x, y); c.scale(z, z); c.translate(-x, -y); rr(c, x, y - 30, w, 78, 24); c.fillStyle = '#fffdf6'; c.fill(); c.fillStyle = '#5a3c4c'; c.font = `700 36px ${SANS}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, x + 32, y + 11); c.restore(); }
  // 床邊的鐘
  c.fillStyle = '#8b5f55'; rr(c, 960, 800, 640, 30, 8); c.fill(); c.fillStyle = '#744c48'; c.fillRect(1000, 828, 26, 150); c.fillRect(1534, 828, 26, 150); c.fillStyle = 'rgba(70,34,48,.35)'; c.fillRect(1030, 792, 520, 10);
  c.fillStyle = '#3a2b45'; rr(c, 1020, 562, 520, 236, 30); c.fill(); c.fillStyle = '#1b1530'; rr(c, 1046, 588, 468, 184, 18); c.fill(); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 1280, 680, 330, '255,120,70', .30); c.restore(); c.fillStyle = '#ff9566'; c.textAlign = 'center'; c.font = `900 150px ${SANS}`; c.fillText('14:00', 1296, 690); c.font = `700 30px ${SANS}`; c.fillText('下午', 1096, 612);
  layer(c, l => stone(l, 1735, 880, 168, { rot: .5, notes: [[-.10, -.10, -.5, '#ffe08a', '11 點睡', .62, .15]] }), l => { const g = l.createLinearGradient(1560, 0, 1900, 0); g.addColorStop(0, 'rgba(255,216,150,.26)'); g.addColorStop(1, 'rgba(90,40,70,.34)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
}

// 凌晨兩點看立志影片
function cVideo(c, t = 5.8) {
  const pop = back(seg(t, .3, .9));
  c.fillStyle = vgrad(c, 0, 860, [[0, '#1d2150'], [1, '#3a3b78']]); c.fillRect(0, 0, W, H); c.fillStyle = '#28264f'; c.fillRect(0, 860, W, 220);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 1330, 480, 900, '255,170,90', .42); c.restore();
  rr(c, 90, 90, 240, 96, 14); c.fillStyle = '#12142f'; c.fill(); c.fillStyle = '#ff9d6b'; c.font = `700 58px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('02:00', 210, 141);
  c.fillStyle = '#6d5160'; rr(c, -60, 620, 74, 420, 14); c.fill(); c.fillStyle = '#8a6a72'; rr(c, -40, 900, 830, 118, 14); c.fill(); c.fillStyle = '#c9c4e2'; rr(c, -40, 822, 820, 104, 30); c.fill(); c.fillStyle = '#dedaf0'; rr(c, 6, 742, 210, 104, 44); c.fill(); c.fillStyle = '#4e61a2'; smooth(c, [[300, 836], [520, 806], [800, 812], [812, 900], [798, 1000], [560, 986], [330, 1000], [270, 910]]); c.fill();
  layer(c, l => sitter(l, { x: 500, y: 862, s: 1.5, hold: 'phone', eyes: lerp(.45, 1.15, seg(t, 1.6, 2.2)) * blink(t, .2), gaze: [7, 0], tilt: .06, mouth: t > 2 ? 'smile' : 'flat', float: .8, breath: Math.sin(t * 2.2) * 3, talk: t === 5.8 ? 0 : talk(t, 4.6, 6.9) }), l => { const g = l.createLinearGradient(280, 0, 740, 0); g.addColorStop(0, 'rgba(28,30,92,.52)'); g.addColorStop(1, 'rgba(255,190,110,.22)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
  // 放大的手機畫面
  if (pop > 0) { c.save(); c.translate(1340, 480); c.rotate(-.04); c.scale(pop, pop); rr(c, -430, -330, 860, 640, 52); c.fillStyle = '#11132c'; c.fill(); rr(c, -404, -304, 808, 588, 32); c.save(); c.clip();
  c.fillStyle = vgrad(c, -304, 284, [[0, '#0c1020'], [.62, '#27324d'], [1, '#3b4660']]); c.fillRect(-404, -304, 808, 588);
  c.fillStyle = '#141a2c'; poly(c, [[-404, 60], [-300, 0], [-190, 40], [-60, -30], [90, 34], [230, -20], [404, 50], [404, 160], [-404, 160]]); c.fill(); c.fillStyle = '#1d2233'; poly(c, [[-404, 130], [404, 130], [404, 284], [-404, 284]]); c.fill();
  c.fillStyle = '#d8dce8'; for (let i = -1; i < 7; i++) { const x = -404 + ((i * 150 - t * 420) % 900 + 900) % 900 - 60; c.fillRect(x, 214, 74, 7); }
  glow(c, 236, 40, 330, '255,214,150', .75); ell(c, 236, 40, 15, 15); c.fillStyle = '#fff3d4'; c.fill();
  { const w = t * 9, by = 196 - Math.abs(Math.sin(w)) * 12; c.save(); c.translate(6, by); c.strokeStyle = c.fillStyle = '#05070f'; c.lineCap = 'round'; c.lineJoin = 'round';
    const limb = (x, y, a1, l1, a2, l2, wd) => { const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(kx + Math.sin(a2) * l2, ky + Math.cos(a2) * l2); c.stroke(); };
    for (const s of [0, Math.PI]) { const p = Math.sin(w + s); limb(0, -92, p * .95, 46, p * .95 - .55 - .65 * Math.max(0, -Math.cos(w + s)), 46, 20); } c.lineWidth = 42; c.beginPath(); c.moveTo(0, -98); c.lineTo(17, -156); c.stroke(); for (const s of [0, Math.PI]) { const p = Math.sin(w + s + Math.PI); limb(17, -162, p * .9, 34, p * .9 + 1.5, 32, 14); } ell(c, 30, -204, 21, 24); c.fill(); c.restore(); }
  c.strokeStyle = 'rgba(200,216,240,.34)'; c.lineWidth = 3; { const R = rng(77); for (let i = 0; i < 70; i++) { const x = -420 + R() * 860, y = -310 + ((R() * 600 + t * 900) % 600); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9, y + 34); c.stroke(); } }
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = `900 82px ${SANS}`; c.fillText('DAVID GOGGINS', 0, -226); c.font = `700 40px ${SANS}`; c.fillStyle = '#ffcf6b'; c.fillText('激勵影片精選', 0, -158);
  c.fillStyle = 'rgba(20,14,34,.55)'; c.fillRect(-404, 236, 808, 48); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-360, 256, 720, 8); c.fillStyle = '#ff5a4a'; const pg = clamp(.40 + t * .077); c.fillRect(-360, 256, 720 * pg, 8); ell(c, -360 + 720 * pg, 260, 13, 13); c.fill(); c.restore(); c.restore(); }
}
// 一直按貪睡
function cSnooze(c, t = 9) {
  const hits = [.5, 1.2, 1.9, 2.5, 3.1, 4.1], press = hits.reduce((s, h) => s + Math.max(0, 1 - Math.abs(t - h) / .16), 0);
  c.fillStyle = vgrad(c, 0, 760, [[0, '#a9c4dd'], [1, '#e6e3dd']]); c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,246,212,.55)'; poly(c, [[1500, 0], [1920, 0], [1120, 1080], [360, 1080]]); c.fill();
  c.fillStyle = '#7b5d68'; rr(c, 60, 430, 90, 600, 20); c.fill(); c.fillStyle = '#8a6a72'; rr(c, 90, 900, 1800, 130, 20); c.fill(); c.fillStyle = '#f7f3f8'; rr(c, 110, 770, 1780, 160, 50); c.fill(); c.fillStyle = '#ffffff'; rr(c, 150, 610, 470, 210, 90); c.fill(); c.fillStyle = 'rgba(150,150,196,.25)'; rr(c, 180, 750, 420, 64, 32); c.fill();
  layer(c, l => sitter(l, { x: 1010, y: 720, s: 1.8, rot: -Math.PI / 2 + .06, eyes: .16, gaze: [0, 2], mouth: 'sad', brow: 1, float: .5 }), l => { l.fillStyle = 'rgba(90,90,150,.16)'; l.fillRect(-100, -100, 2200, 1400); });
  c.fillStyle = '#5f74b8'; smooth(c, [[690, 640], [800, 500], [1060, 470], [1420, 520], [1800, 610], [1900, 760], [1900, 960], [1300, 950], [760, 940], [660, 800]]); c.fill(); c.fillStyle = '#4e61a2'; smooth(c, [[900, 820], [1300, 700], [1860, 760], [1900, 960], [1300, 952], [860, 944]]); c.fill();
  // 伸出來按手機的手
  c.save(); c.translate(980, 610); c.rotate(.10 * (t > 4.4 ? io(seg(t, 5.6, 6.4)) * 3 : 0) - .05 * press); c.translate(-980 + 12 * press, -610 - 8 * press);
  c.lineCap = 'round'; c.strokeStyle = '#b3742a'; c.lineWidth = 72; c.beginPath(); c.moveTo(980, 610); c.quadraticCurveTo(1060, 470, 1180, 420); c.stroke(); c.strokeStyle = '#dd9b3b'; c.lineWidth = 62; c.beginPath(); c.moveTo(976, 606); c.quadraticCurveTo(1056, 466, 1176, 416); c.stroke(); ell(c, 1208, 402, 34, 30); c.fillStyle = '#f1caa9'; c.fill(); c.strokeStyle = '#f1caa9'; c.lineWidth = 20; c.beginPath(); c.moveTo(1216, 398); c.lineTo(1262, 372); c.stroke(); c.restore();
  // 一排鬧鐘
  const al = ['7:00', '7:05', '7:10', '7:15', '7:30', '8:00', '8:40']; al.forEach((s, i) => { const x = [250, 560, 870, 330, 660, 0, 1290][i], y = [70, 40, 78, 236, 214, 0, 150][i]; if (i === 5) return; const at = i === 6 ? 3.6 : i * .7, z = back(seg(t, at, at + .3)); if (z <= 0) return; const last = i === 6, w = last ? 470 : 270, h = last ? 300 : 128; c.save(); c.translate(x + w / 2, y + h / 2); c.rotate([-.05, .03, .05, .04, -.04, 0, .02][i]); c.scale(z, z); c.fillStyle = 'rgba(60,60,100,.20)'; rr(c, -w / 2 + 8, -h / 2 + 12, w, h, 26); c.fill(); c.fillStyle = last ? '#2b2b52' : '#fffdf8'; rr(c, -w / 2, -h / 2, w, h, 26); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (last) { c.fillStyle = '#ffd48a'; c.font = `900 118px ${SANS}`; c.fillText(s, 0, -48); c.fillStyle = '#ff8a5c'; rr(c, -170, 42, 340, 78, 39); c.fill(); c.fillStyle = '#fff'; c.font = `700 40px ${SANS}`; c.fillText('再睡 5 分鐘', 0, 82); } else { c.fillStyle = '#4b4670'; c.font = `900 58px ${SANS}`; c.fillText(s, 0, -20); c.fillStyle = '#a19cbb'; c.font = `500 28px ${SANS}`; c.fillText(t > at + .55 ? '已延後' : '鬧鐘', 0, 34); } c.restore(); });
}

// 考完小考，跟朋友玩遊戲玩到很晚
function cGame(c, t = 9) {
  c.fillStyle = vgrad(c, 0, 860, [[0, '#231c4c'], [1, '#43336f']]); c.fillRect(0, 0, W, H); c.fillStyle = '#2b2350'; c.fillRect(0, 860, W, 220);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 1330, 460, 900, '90,190,255', .34); glow(c, 420, 980, 520, '190,80,220', .16); c.restore();
  rr(c, 90, 90, 240, 96, 14); c.fillStyle = '#12102c'; c.fill(); c.fillStyle = '#ff9d6b'; c.font = `700 58px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('02:40', 210, 141);
  // 螢幕
  c.fillStyle = '#5a4467'; rr(c, 860, 822, 960, 34, 8); c.fill(); c.fillStyle = '#4a3757'; c.fillRect(910, 854, 28, 160); c.fillRect(1742, 854, 28, 160); c.fillStyle = '#15132e'; c.fillRect(1296, 750, 88, 60); rr(c, 1220, 802, 240, 22, 8); c.fill();
  rr(c, 900, 170, 880, 596, 26); c.fill(); rr(c, 924, 194, 832, 548, 12); c.save(); c.clip(); c.fillStyle = '#2f5d3f'; c.fillRect(924, 194, 832, 548);
  { const R = rng(55), X0 = 990, Y0 = 690, X1 = 1690, Y1 = 246; c.fillStyle = '#23492f'; for (let i = 0; i < 80; i++) { const x = 940 + R() * 800, y = 210 + R() * 516, r = 14 + R() * 24; ell(c, x, y, r, r * .8); c.fill(); }
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#3f8fb5'; c.lineWidth = 54; c.beginPath(); c.moveTo(1000, 236); c.quadraticCurveTo(1300, 420, 1690, 700); c.stroke();
    const lane = p => { c.strokeStyle = '#b79a68'; c.lineWidth = 34; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); }; lane([[X0, Y0], [X0, Y1], [X1, Y1]]); lane([[X0, Y0], [X1, Y1]]); lane([[X0, Y0], [X1, Y0], [X1, Y1]]);
    const base = (x, y, k) => { ell(c, x, y, 52, 52); c.fillStyle = '#8f8a9c'; c.fill(); poly(c, [[x, y - 34], [x + 26, y], [x, y + 34], [x - 26, y]]); c.fillStyle = k; c.fill(); }; base(X0, Y0, '#4ea6ff'); base(X1, Y1, '#ff5a5a');
    const tower = (x, y, k) => { c.fillStyle = '#d9d4c7'; c.fillRect(x - 10, y - 26, 20, 36); poly(c, [[x - 15, y - 26], [x, y - 46], [x + 15, y - 26]]); c.fillStyle = k; c.fill(); }; for (const u of [.30, .44]) { tower(lerp(X0, X1, u), lerp(Y0, Y1, u), '#4ea6ff'); tower(X0, lerp(Y0, Y1, u + .1), '#4ea6ff'); tower(lerp(X0, X1, u + .1), Y0, '#4ea6ff'); } for (const u of [.60, .74]) { tower(lerp(X0, X1, u), lerp(Y0, Y1, u), '#ff5a5a'); tower(lerp(X0, X1, u), Y1, '#ff5a5a'); tower(X1, lerp(Y0, Y1, u), '#ff5a5a'); }
    for (let i = 0; i < 6; i++) { const u = .47 + .015 * i + .01 * Math.sin(t * 6 + i); ell(c, lerp(X0, X1, u) + (i % 2 ? 9 : -9), lerp(Y0, Y1, u) + (i % 2 ? 9 : -9), 6, 6); c.fillStyle = i < 3 ? '#4ea6ff' : '#ff5a5a'; c.fill(); }
    for (const [x, y, k] of [[1270, 520, '#ffd45c'], [1200, 566, '#8fe0a0'], [1420, 420, '#ff8a8a'], [1040, 420, '#b9a0ff']]) { const d = t === 9 ? 0 : Math.sin(t * 3 + x) * 10; ell(c, x + d, y, 17, 17); c.fillStyle = k; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#1b1530'; c.fillRect(x + d - 24, y - 34, 48, 8); c.fillStyle = '#6ee07a'; c.fillRect(x + d - 24, y - 34, 36, 8); }
    c.fillStyle = '#17142e'; rr(c, 1160, 676, 360, 66, 10); c.fill(); [...'QWER'].forEach((k, i) => { c.fillStyle = ['#5a7bd8', '#4fae8a', '#c98a3c', '#b5506a'][i]; rr(c, 1182 + i * 82, 686, 66, 48, 8); c.fill(); c.fillStyle = '#fff'; c.font = `900 26px ${SANS}`; c.textAlign = 'center'; c.fillText(k, 1215 + i * 82, 711); });
    c.fillStyle = '#17142e'; c.fillRect(924, 194, 832, 40); c.fillStyle = '#e9e4ff'; c.font = `700 24px ${SANS}`; c.fillText('英雄聯盟', 1340, 215); }
  c.lineJoin = 'round'; c.font = `900 150px ${SANS}`; c.strokeStyle = '#b4502a'; c.lineWidth = 24; c.strokeText('勝利', 1340, 384); c.fillStyle = '#ffe45c'; c.fillText('勝利', 1340, 384); rr(c, 1190, 500, 300, 88, 44); c.fillStyle = '#ff6a55'; c.fill(); c.fillStyle = '#fff'; c.font = `900 46px ${SANS}`; c.fillText('再玩一場', 1340, 546); c.restore();
  // 朋友的語音
  for (const [x, y, w, s, k, at] of [[430, 92, 270, '再一場！', '#ffb3a7', .5], [560, 214, 330, '考完了啦～', '#b9e3c6', 1.7]]) { const z = back(seg(t, at, at + .3)); if (z <= 0) continue; c.save(); c.translate(x, y + 44); c.scale(z, z); c.translate(-x, -y - 44); ell(c, x - 6, y + 44, 38, 38); c.fillStyle = k; c.fill(); for (const d of [-12, 12]) { ell(c, x - 6 + d, y + 40, 4.5, 6); c.fillStyle = '#3a3450'; c.fill(); } rr(c, x + 46, y, w, 88, 28); c.fillStyle = '#fffdf6'; c.fill(); c.fillStyle = '#3f3460'; c.font = `700 42px ${SANS}`; c.textAlign = 'left'; c.fillText(s, x + 78, y + 46); c.restore(); }
  // 小考考卷
  c.save(); c.translate(690, 978); c.rotate(-.16); c.fillStyle = 'rgba(10,8,30,.4)'; c.fillRect(-92, -52, 200, 124); c.fillStyle = '#f7f3ea'; c.fillRect(-100, -62, 200, 124); c.fillStyle = '#4b4670'; c.font = `900 40px ${SANS}`; c.textAlign = 'center'; c.fillText('小考', -30, -18); c.fillStyle = '#c9c4d8'; c.fillRect(-76, 18, 150, 7); c.fillRect(-76, 36, 110, 7); c.restore();
  const X = 400, Y = 930, S = 1.55;
  c.fillStyle = 'rgba(12,8,36,.45)'; ell(c, X, Y + 6, 200, 26); c.fill();
  layer(c, l => { sitter(l, { x: X, y: Y, s: S, eyes: 1.1 * blink(t, .3), gaze: [7, -1], mouth: 'smile', talk: t === 9 ? .5 : talk(t, 2.7, 4.6), breath: t === 9 ? 0 : Math.sin(t * 3) * 3 }); l.lineCap = 'round';
    const hy = Y - 236 * S; l.strokeStyle = '#1c1a38'; l.lineWidth = 20; l.beginPath(); l.ellipse(X, hy, 88 * S, 104 * S, 0, Math.PI * 1.03, Math.PI * 1.97); l.stroke(); for (const s of [-1, 1]) { rr(l, X + s * 82 * S - 22, hy - 18, 44, 84, 20); l.fillStyle = '#5ad1ff'; l.fill(); } l.lineWidth = 8; l.beginPath(); l.moveTo(X + 82 * S, hy + 60); l.quadraticCurveTo(X + 84 * S, hy + 112, X + 34 * S, hy + 92); l.stroke();
    const gy = Y - 58 * S; l.fillStyle = '#8a6a72'; rr(l, X - 176, gy + 12, 352, 22, 9); l.fill(); l.fillStyle = '#1b1936'; rr(l, X - 158, gy - 16, 206, 30, 7); l.fill(); for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { l.fillStyle = ['#ff6f91', '#ffd45c', '#6ee0b0', '#5ad1ff', '#b9a0ff'][(i + r * 2 + Math.floor(t * 4)) % 5]; l.fillRect(X - 150 + i * 16, gy - 11 + r * 11, 12, 8); }
    ell(l, X + 112, gy + 1, 21, 14); l.fillStyle = '#ece8f6'; l.fill(); const k = t === 9 ? 0 : Math.sin(t * 17) * 3; for (const [x, y] of [[X - 74, gy - 18 + k], [X + 112, gy - 9]]) { ell(l, x, y, 25, 19); l.fillStyle = '#f1caa9'; l.fill(); } },
    l => { const g = l.createLinearGradient(180, 0, 660, 0); g.addColorStop(0, 'rgba(38,20,92,.50)'); g.addColorStop(1, 'rgba(110,210,255,.22)'); l.fillStyle = g; l.fillRect(-100, -100, 2200, 1400); });
}

const CONCEPTS = [
  [cLoop, '旁白', '石頭每次都從同一個地方滾下去。'],
  [cTwo, '白天的阿哲', '你為什麼每天晚上都把它推回來？'],
  [cGuest, '薛西弗斯', '我的石頭是神罰的。你的是誰罰的？'],
  [cStone, '石頭', '他以為是我滾下去，其實每次都是他先放手。'],
  [cClass, '阿哲', '……剛剛講到哪裡了？'],
  [cLate, '阿哲', '兩點……下午兩點？'],
  [cVideo, '阿哲', 'Goggins 還在跑，我明天七點起床！'],
  [cSnooze, '阿哲', '再五分鐘……'],
  [cGame, '阿哲', '好啊，反正考完了。']];
function renderConcept(c, i, k, subs) {
  const [f, who, text] = CONCEPTS[i]; c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; f(c); c.setTransform(k, 0, 0, k, 0, 0); vignette(c, .34); grain(c, i); if (subs) subtitle(c, who, text, W / 2, 1);
}
