// 皮影戲模板：背光紙幕、關節皮偶、鏤空花紋、戲台框。
// 可重用的函式：screenLight / sky / ground / boulder / shrub / pine / zhe / rods / stageFrame / placard / subtitle
export const duration = 8;

const W = 1920, H = 1080;
const SCR = { x: 60, y: 40, w: 1800, h: 860 };          // 紙幕範圍
const INK = '#1d120a';                                 // 皮革（不透光）
const HOLE = '#ffffff';                                // 鏤空（全透光）
const SERIF = '"Noto Serif CJK TC", serif';
const SANS = '"Noto Sans CJK TC", sans-serif';

// ---------- 小工具 ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const ss = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const rad = d => d * Math.PI / 180;
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, seed = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u); }
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mk(w = W, h = H) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// 關鍵格：[[t, v], ...]，每段用 smoothstep
function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
    return lerp(v0, v1, ss(t0, t1, t));
  }
  return keys[keys.length - 1][1];
}
// 阻尼彈跳：t0 開始，回傳 0 附近擺盪的值（皮偶被抖一下）
function jolt(t, t0, amp = 1, freq = 9, damp = 5) { if (t < t0) return 0; const u = t - t0; return amp * Math.sin(u * freq) * Math.exp(-u * damp); }
function mixHex(a, b, u) {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], u)).toString(16).padStart(2, '0')).join('');
}

// ---------- 場景地形 ----------
// 山頂地面高度（紙幕座標）
function gy(x) { return 742 + 0.00007 * (x - 960) ** 2 + 95 * ss(660, 90, x) - 10 * Math.exp(-(((x - 950) / 160) ** 2)); }

// ---------- 紙幕的光（日/夜） ----------
// 回傳一張「透光度」畫布；所有幕上物件之後用 multiply 疊上去
function screenLight(night) {
  const c = mk(), g = c.getContext('2d'), R = rng(7);
  const lamp = g.createRadialGradient(950, 520, 30, 950, 560, 1100);
  if (night) { lamp.addColorStop(0, '#fff3d6'); lamp.addColorStop(0.35, '#f6d39a'); lamp.addColorStop(0.7, '#b77a44'); lamp.addColorStop(1, '#3e2212'); }
  else { lamp.addColorStop(0, '#fff6dc'); lamp.addColorStop(0.5, '#f6dca6'); lamp.addColorStop(1, '#c08a52'); }
  g.fillStyle = lamp; g.fillRect(0, 0, W, H);
  if (night) {
    // 上方靛藍濾片
    g.globalCompositeOperation = 'multiply';
    const gel = g.createLinearGradient(0, SCR.y, 0, 520);
    gel.addColorStop(0, '#222c58'); gel.addColorStop(0.4, '#9aa1c8'); gel.addColorStop(1, '#ffffff');
    g.fillStyle = gel; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }
  // 紙的接縫與纖維
  g.globalAlpha = 0.07; g.strokeStyle = '#3a2410'; g.lineWidth = 2;
  for (const sx of [510, 960, 1410]) { g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx + 3, H); g.stroke(); }
  g.lineWidth = 1;
  for (let i = 0; i < 2600; i++) {
    const x = R() * W, y = R() * H, a = R() * Math.PI, l = 6 + R() * 26;
    g.globalAlpha = 0.035 + R() * 0.05; g.strokeStyle = R() < 0.5 ? '#5a3a1c' : '#fff6e0';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // 細顆粒
  const id = g.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
  g.globalAlpha = 1;
  return c;
}

// 月亮與星星畫在光層上（被雲遮得到）
function moonAndStars(g, t, mx = 1240, my = 205) {
  const halo = g.createRadialGradient(mx, my, 50, mx, my, 330);
  halo.addColorStop(0, 'rgba(255,244,214,0.55)'); halo.addColorStop(1, 'rgba(255,244,214,0)');
  g.fillStyle = halo; g.fillRect(mx - 340, my - 340, 680, 680);
  g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(mx, my, 62, 0, Math.PI * 2); g.fill();
  // 月面淡淡的紋
  g.fillStyle = 'rgba(214,196,160,0.35)';
  for (const [dx, dy, r] of [[-18, -10, 14], [14, 12, 10], [20, -22, 7], [-6, 24, 8]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, 7); g.fill(); }
  const R = rng(31);
  for (let i = 0; i < 46; i++) {
    const x = SCR.x + 40 + R() * (SCR.w - 80), y = SCR.y + 70 + R() * 330, s = 1.2 + R() * 2.2, ph = R() * 10;
    if (Math.hypot(x - mx, y - my) < 110) continue;
    const tw = 0.45 + 0.55 * vnoise(t * 2.2 + ph, i);
    g.fillStyle = `rgba(255,246,220,${0.75 * tw})`;
    g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    if (s > 2.8) { g.globalAlpha = 0.4 * tw; g.fillRect(x - 7, y - 0.6, 14, 1.2); g.fillRect(x - 0.6, y - 7, 1.2, 14); g.globalAlpha = 1; }
  }
}

// ---------- 鏤刻小件 ----------
function rivet(g, x, y, r = 7) { g.fillStyle = INK; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#f2e2c2'; g.beginPath(); g.arc(x, y, r * 0.36, 0, 7); g.fill(); }
// 卷雲紋（皮影常見）：深色區裡刻出亮線
function swirl(g, x, y, r, dir = 1, col = HOLE, lw = 3) {
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath();
  for (let a = 0; a <= Math.PI * 3.2; a += 0.12) { const rr = r * (1 - a / (Math.PI * 3.6)); const px = x + Math.cos(a * dir) * rr, py = y + Math.sin(a * dir) * rr; a === 0 ? g.moveTo(px, py) : g.lineTo(px, py); }
  g.stroke();
}
// 一般部件：先填染色片，再描粗皮邊
function leather(g, path, panel, edge = 9, carve) {
  g.fillStyle = panel; path(g); g.fill();
  if (carve) { g.save(); path(g); g.clip(); carve(g); g.restore(); }
  g.strokeStyle = INK; g.lineWidth = edge; g.lineJoin = 'round'; path(g); g.stroke();
}
function taperPath(L, w0, w1) {
  return g => { g.beginPath(); g.moveTo(-w0 / 2, 0); g.lineTo(-w1 / 2, L); g.arc(0, L, w1 / 2, Math.PI, 0, true); g.lineTo(w0 / 2, 0); g.arc(0, 0, w0 / 2, 0, Math.PI, true); g.closePath(); };
}

// ---------- 背景：遠山、雲 ----------
function farMountains() {
  const c = mk(), g = c.getContext('2d'), R = rng(3);
  g.filter = 'blur(2.5px)';
  const ridge = (base, amp, seed, col) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 12) {
      const y = base - amp * (0.55 * vnoise(x / 260, seed) + 0.3 * vnoise(x / 90, seed + 1) + 0.15 * vnoise(x / 30, seed + 2));
      g.lineTo(x, y);
    }
    g.lineTo(W, H); g.closePath(); g.fill();
  };
  ridge(600, 220, 1, '#b9bdd3');
  g.filter = 'blur(1.5px)';
  ridge(690, 200, 4, '#8a8fae');
  // 山間霧帶（白＝亮）
  g.filter = 'blur(14px)';
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillRect(0, 650, W, 40);
  g.filter = 'none';
  // 遠山上的細刻線（像剪紙層）
  g.globalAlpha = 0.25; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
  for (let i = 0; i < 16; i++) { const x = R() * W, y = 560 + R() * 120; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 18, x + 70, y - 4); g.stroke(); }
  g.globalAlpha = 1;
  return c;
}
// 雲片：淡染色的捲雲剪紙，會飄
function cloud(g, x, y, s, a = 1) {
  g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = a;
  const path = g2 => {
    g2.beginPath();
    g2.moveTo(-170, 20);
    g2.bezierCurveTo(-180, -20, -130, -40, -100, -22);
    g2.bezierCurveTo(-90, -70, -20, -76, 0, -36);
    g2.bezierCurveTo(30, -70, 100, -60, 100, -18);
    g2.bezierCurveTo(140, -30, 180, 0, 160, 20);
    g2.closePath();
  };
  leather(g, path, '#c7cce0', 6, g2 => { swirl(g2, -100, -4, 20, 1, '#6d7396', 3); swirl(g2, -4, -10, 26, -1, '#6d7396', 3); swirl(g2, 96, 0, 16, 1, '#6d7396', 3); });
  g.restore();
}

// ---------- 中景：山頂地面（含松樹） ----------
function groundLayer() {
  const c = mk(), g = c.getContext('2d'), R = rng(11);
  // 地面主體
  const path = g2 => { g2.beginPath(); g2.moveTo(0, H); for (let x = 0; x <= W; x += 10) g2.lineTo(x, gy(x) + 4 * vnoise(x / 23, 9)); g2.lineTo(W, H); g2.closePath(); };
  g.fillStyle = INK; path(g); g.fill();
  // 地層：表土下一排不規則的染色石塊（苔綠、赭石），大小錯落
  const cols = ['#5f6c3f', '#7a5c3a', '#56603d', '#8a6a42', '#6b6a4a'];
  for (let i = 0; i < 48; i++) {
    const x = R() * W, depth = 40 + Math.pow(R(), 1.6) * 150, r = 20 + R() * 34 * (1 - depth / 260);
    const cy = gy(x) + depth;
    const path = g2 => { g2.beginPath(); const n = 9, ph = R() * 6; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2; const rr = r * (0.78 + 0.22 * Math.sin(a * 3 + ph)); const px = x + Math.cos(a) * rr * 1.35, py = cy + Math.sin(a) * rr * 0.8; k ? g2.lineTo(px, py) : g2.moveTo(px, py); } g2.closePath(); };
    leather(g, path, cols[i % 5], 5, g2 => { g2.strokeStyle = INK; g2.lineWidth = 2; g2.beginPath(); g2.arc(x - r * 0.3, cy - r * 0.1, r * 0.5, 3.6, 5.4); g2.stroke(); });
  }
  // 深色區的卷雲鏤刻
  for (let i = 0; i < 14; i++) { const x = 90 + i * 130 + R() * 40; swirl(g, x, gy(x) + 150 + R() * 40, 18 + R() * 10, i % 2 ? 1 : -1, '#e9d6b0', 3); }
  g.restore();
  // 地表草刻（亮的小三角孔）
  g.fillStyle = '#e8d3aa';
  for (let x = 20; x < W; x += 16 + R() * 10) {
    const y = gy(x) + 12 + R() * 6, h = 8 + R() * 8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + h); g.lineTo(x - 3, y + h); g.closePath(); g.fill();
  }
  // 草叢剪影立在地表
  g.fillStyle = INK;
  for (let x = 10; x < W; x += 9 + R() * 14) {
    const y = gy(x) + 3, h = 10 + R() * 22, lean = (R() - 0.5) * 14;
    g.beginPath(); g.moveTo(x - 3, y); g.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h); g.quadraticCurveTo(x + lean * 0.3 + 2, y - h * 0.5, x + 3, y); g.closePath(); g.fill();
  }
  pine(g, 1700, gy(1700) + 6, 1.0);
  oldTree(g, 300, gy(300) + 8, 0.9);
  return c;
}

// 松樹：深色樹幹＋一層層扁平的綠染針葉＋深色針紋
function pine(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = INK; g.beginPath(); g.moveTo(-18, 0); g.quadraticCurveTo(-6, -200, -4, -440); g.lineTo(6, -440); g.quadraticCurveTo(12, -200, 20, 0); g.closePath(); g.fill();
  // 斜枝
  g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = 'round';
  for (const [ty, d, l] of [[-140, -1, 90], [-210, 1, 110], [-290, -1, 80], [-350, 1, 70]]) { g.beginPath(); g.moveTo(0, ty + 30); g.quadraticCurveTo(d * l * 0.5, ty + 10, d * l, ty); g.stroke(); }
  const tiers = [[-430, 50, 0], [-370, 80, 10], [-300, 115, -14], [-225, 140, 12], [-150, 150, -8]];
  for (const [ty, w, off] of tiers) {
    const path = g2 => { g2.beginPath(); g2.moveTo(off - w, ty + 26); const n = 7; for (let k = 0; k <= n; k++) { const px = off - w + k / n * 2 * w; g2.quadraticCurveTo(px - w / n, ty + 40, px, ty + 28); } g2.quadraticCurveTo(off + w * 0.6, ty - 12, off, ty - 30); g2.quadraticCurveTo(off - w * 0.6, ty - 12, off - w, ty + 26); g2.closePath(); };
    leather(g, path, '#4d6a3e', 7, g2 => {
      g2.strokeStyle = INK; g2.lineWidth = 2;
      for (let k = -w + 10; k < w; k += 9) { g2.beginPath(); g2.moveTo(off + k * 0.3, ty - 10); g2.lineTo(off + k, ty + 30); g2.stroke(); }
    });
  }
  g.restore();
}

// 歪脖子老樹：深色枝幹，枝上刻亮紋，少量染色葉片
function oldTree(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = INK;
  g.beginPath(); g.moveTo(-22, 0); g.bezierCurveTo(-30, -90, 30, -140, 10, -230); g.bezierCurveTo(0, -270, 40, -300, 90, -310); g.lineTo(94, -298); g.bezierCurveTo(50, -286, 24, -262, 28, -228); g.bezierCurveTo(50, -140, -4, -90, 24, 0); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineCap = 'round';
  for (const [x0, y0, x1, y1, w] of [[14, -170, -70, -230, 9], [-58, -222, -96, -232, 5], [20, -250, -20, -320, 7], [60, -300, 120, -350, 6], [86, -306, 150, -296, 5]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 20, x1, y1); g.stroke(); }
  g.strokeStyle = '#e9d6b0'; g.lineWidth = 2;
  for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(-6 + k * 4, -20 - k * 40); g.quadraticCurveTo(10, -50 - k * 40, 4 + k * 3, -70 - k * 40); g.stroke(); }
  for (const [lx, ly, r] of [[-96, -238, 26], [-20, -330, 30], [124, -360, 28], [154, -300, 22], [-60, -250, 18]]) {
    leather(g, g2 => { g2.beginPath(); g2.ellipse(lx, ly, r * 1.3, r * 0.75, -0.2, 0, 7); }, '#5d6e3c', 6, g2 => { g2.strokeStyle = INK; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(lx - r, ly); g2.lineTo(lx + r, ly); g2.stroke(); for (let k = -2; k <= 2; k++) { g2.beginPath(); g2.moveTo(lx + k * r * 0.35, ly); g2.lineTo(lx + k * r * 0.35 + 8, ly - 10); g2.stroke(); } });
  }
  g.restore();
}

// ---------- 前景：靠近燈的大草（糊、深） ----------
function foreground() {
  const c = mk(), g = c.getContext('2d'), R = rng(21);
  g.filter = 'blur(7px)'; g.fillStyle = '#2a1a10';
  const tuft = (x0, x1, hmin, hmax, n) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + R() * (x1 - x0), h = hmin + R() * (hmax - hmin), lean = (R() - 0.5) * 120, w = 10 + R() * 14;
      g.beginPath(); g.moveTo(x - w, H); g.quadraticCurveTo(x + lean * 0.3, H - h * 0.6, x + lean, H - h); g.quadraticCurveTo(x + lean * 0.2 + w * 0.6, H - h * 0.5, x + w, H); g.closePath(); g.fill();
    }
  };
  tuft(30, 330, 140, 330, 26);
  tuft(1560, 1880, 120, 300, 22);
  g.filter = 'none';
  return c;
}

// ---------- 石頭（作息） ----------
// o: {x, y(底), rot(度), label1, label2, scale}
function boulder(g, o) {
  const s = o.scale ?? 1;
  g.save(); g.translate(o.x, o.y); g.rotate(rad(o.rot || 0)); g.scale(s, s);
  const pts = [[-176, -10], [-188, -110], [-150, -228], [-60, -300], [52, -306], [146, -250], [190, -140], [178, -30], [120, 4], [-110, 6]];
  const path = g2 => { g2.beginPath(); pts.forEach(([x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]; const mx = (x + nx) / 2, my = (y + ny) / 2; i === 0 ? g2.moveTo(mx, my) : 0; g2.quadraticCurveTo(nx, ny, (nx + pts[(i + 2) % pts.length][0]) / 2, (ny + pts[(i + 2) % pts.length][1]) / 2); }); g2.closePath(); };
  leather(g, path, '#57514a', 12, g2 => {
    // 石面刻面（深線）與苔點
    g2.strokeStyle = INK; g2.lineWidth = 4; g2.lineCap = 'round';
    for (const seg of [[[-150, -200], [-90, -160], [-120, -60]], [[60, -290], [90, -220], [170, -190]], [[-40, -40], [40, -24], [130, -60]]]) { g2.beginPath(); seg.forEach(([x, y], i) => i ? g2.lineTo(x, y) : g2.moveTo(x, y)); g2.stroke(); }
    g2.fillStyle = '#6c7444';
    for (const [x, y, r] of [[-150, -40, 18], [-130, -20, 12], [150, -40, 14], [-40, -285, 10]]) { g2.beginPath(); g2.arc(x, y, r, 0, 7); g2.fill(); }
    // 鏤空刻字（透光）
    g2.fillStyle = '#fff4da'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.font = `900 78px ${SERIF}`; g2.fillText(o.label1 ?? '11 點睡', 0, -196);
    g2.font = `900 78px ${SERIF}`; g2.fillText(o.label2 ?? '7 點起', 0, -94);
    // 兩行字之間的刻線
    g2.strokeStyle = '#fff4da'; g2.lineWidth = 3;
    g2.beginPath(); g2.moveTo(-110, -146); g2.lineTo(110, -146); g2.stroke();
    for (const x of [-124, 124]) { g2.beginPath(); g2.arc(x, -146, 5, 0, 7); g2.stroke(); }
  });
  g.restore();
}

// ---------- 樹叢（白天的阿哲躲在後面） ----------
function shrub(g, x, y, s = 1, sway = 0) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const blobs = [[-70, -60, 62], [0, -96, 72], [72, -58, 60], [-20, -40, 66], [40, -30, 58]];
  for (const [bx, by, r] of blobs) {
    const ox = sway * (-by / 100);
    const path = g2 => { g2.beginPath(); for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 9) { const rr = r * (0.86 + 0.14 * Math.cos(a * 5)); const px = bx + ox + Math.cos(a) * rr, py = by + Math.sin(a) * rr * 0.82; a === 0 ? g2.moveTo(px, py) : g2.lineTo(px, py); } g2.closePath(); };
    leather(g, path, '#55703f', 8, g2 => {
      g2.strokeStyle = INK; g2.lineWidth = 2.5;
      for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + bx; const px = bx + ox + Math.cos(a) * r * 0.45, py = by + Math.sin(a) * r * 0.35; g2.beginPath(); g2.ellipse(px, py, 12, 5, a, 0, 7); g2.stroke(); g2.beginPath(); g2.moveTo(px - 10 * Math.cos(a), py - 10 * Math.sin(a)); g2.lineTo(px + 10 * Math.cos(a), py + 10 * Math.sin(a)); g2.stroke(); }
    });
  }
  g.restore();
}

// ---------- 角色：阿哲皮偶 ----------
// o = { x, y(地面), face(1 右 / -1 左), s, mode:'day'|'night', pose:{...}, eye:'open'|'sleepy'|'wide'|'squint', look(-1..1), mouth(0..1), brow(0..1), spikes(0..1), phone:bool, anchors:[] }
// pose: lean(度,前傾+), head(度,低頭+), lift(px), legN/legF:[髖, 膝], armN/armF:[肩, 肘]（角度皆以「往前」為正，0 = 垂直向下）
const PAL = {
  day: { shirt: '#e8a43c', trim: '#fff0cf', pants: '#7c6446', skin: '#fff1d8', shoe: '#efe5d2', sole: INK },
  night: { shirt: '#4f60b0', trim: '#b9c3ec', pants: '#6c7190', skin: '#fbe9cf', shoe: '#2c2b3a', sock: '#d6d0c4' },
};
const TH = 104, SH = 98, UA = 80, FA = 74;
function zhe(g, o) {
  const P = o.pose, day = o.mode === 'day', pal = PAL[o.mode];
  const far = c => mixHex(c, '#1d120a', 0.28);
  const foot = (hA, kA) => ({ x: TH * Math.sin(rad(hA)) + SH * Math.sin(rad(hA + kA)), y: TH * Math.cos(rad(hA)) + SH * Math.cos(rad(hA + kA)) });
  const hipDrop = Math.max(foot(...P.legN).y, foot(...P.legF).y) + 16;
  const anchors = {};
  const mark = (k, x, y) => { anchors[k] = g.getTransform().transformPoint(new DOMPoint(x, y)); };
  g.save(); g.translate(o.x, o.y); g.scale(o.face * o.s, o.s); g.translate(P.dx || 0, -hipDrop - (P.lift || 0));

  const leg = (hA, kA, isFar) => {
    const pc = isFar ? far(pal.pants) : pal.pants;
    g.save(); g.rotate(-rad(hA));
    leather(g, taperPath(TH, 42, 32), pc, 8, g2 => { g2.strokeStyle = INK; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(4, 14); g2.lineTo(2, TH - 10); g2.stroke(); });
    g.translate(0, TH); g.rotate(-rad(kA));
    leather(g, taperPath(SH, 32, 24), pc, 8);
    g.translate(0, SH); g.rotate(rad(hA + kA) + rad(P.toe || 0));
    // 鞋：白天球鞋、半夜拖鞋配襪子
    if (day) {
      leather(g, g2 => { g2.beginPath(); g2.moveTo(-16, -8); g2.lineTo(14, -10); g2.quadraticCurveTo(40, -6, 44, 8); g2.lineTo(-18, 10); g2.closePath(); }, isFar ? far(pal.shoe) : pal.shoe, 6, g2 => { g2.fillStyle = INK; g2.fillRect(-20, 4, 70, 8); g2.strokeStyle = INK; g2.lineWidth = 2; for (let k = 0; k < 3; k++) { g2.beginPath(); g2.moveTo(4 + k * 8, -9); g2.lineTo(8 + k * 8, -1); g2.stroke(); } });
    } else {
      leather(g, g2 => { g2.beginPath(); g2.moveTo(-14, -10); g2.lineTo(18, -8); g2.quadraticCurveTo(34, -4, 34, 4); g2.lineTo(-14, 4); g2.closePath(); }, isFar ? far(pal.sock) : pal.sock, 5);
      g.fillStyle = isFar ? far(pal.shoe) : pal.shoe; g.strokeStyle = INK; g.lineWidth = 4;
      g.beginPath(); g.roundRect(-20, 4, 62, 9, 4); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(4, 4); g.quadraticCurveTo(14, -12, 26, 4); g.lineWidth = 7; g.stroke();
    }
    g.restore();
    const k = foot(hA, 0); // 膝蓋位置（只用 thigh）
    rivet(g, TH * Math.sin(rad(hA)) * -1 * -1, TH * Math.cos(rad(hA)), 6);
  };

  const arm = (sA, eA, isFar, hand) => {
    const sc = isFar ? far(pal.shirt) : pal.shirt;
    g.save(); g.translate(2, -128); g.rotate(-rad(sA));
    leather(g, taperPath(UA, 34, 28), sc, 8, g2 => { if (!day) { g2.strokeStyle = INK; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(-14, UA - 8); g2.lineTo(14, UA - 8); g2.stroke(); } });
    g.translate(0, UA); g.rotate(-rad(eA));
    leather(g, taperPath(FA, 26, 20), sc, 8, g2 => { g2.fillStyle = INK; g2.fillRect(-14, FA - 14, 28, 3); });
    g.translate(0, FA + 4);
    const sk = isFar ? far(pal.skin) : pal.skin;
    if (hand === 'point') {
      leather(g, g2 => { g2.beginPath(); g2.ellipse(0, 8, 12, 14, 0, 0, 7); }, sk, 5);
      leather(g, g2 => { g2.beginPath(); g2.roundRect(-4, 10, 9, 30, 4); }, sk, 4);
    } else if (hand === 'flat') {
      leather(g, g2 => { g2.beginPath(); g2.roundRect(-11, -2, 22, 34, 9); }, sk, 5, g2 => { g2.strokeStyle = INK; g2.lineWidth = 1.5; for (let k = -1; k <= 1; k++) { g2.beginPath(); g2.moveTo(k * 5, 18); g2.lineTo(k * 5, 30); g2.stroke(); } });
    } else {
      leather(g, g2 => { g2.beginPath(); g2.ellipse(0, 9, 12, 14, 0, 0, 7); }, sk, 5);
    }
    if (hand === 'phone') {
      g.save(); g.translate(8, 6); g.rotate(rad(-20));
      g.fillStyle = INK; g.beginPath(); g.roundRect(-10, -26, 20, 36, 4); g.fill();
      g.fillStyle = HOLE; g.beginPath(); g.roundRect(-7, -23, 14, 28, 2); g.fill();
      mark('phone', 0, -9);
      g.restore();
    }
    mark(isFar ? 'handF' : 'handN', 0, 12);
    g.restore();
    // 肩、肘鉚釘
    g.save(); g.translate(2, -128); rivet(g, 0, 0, 7);
    g.rotate(-rad(sA)); rivet(g, 0, UA, 5.5); g.restore();
  };

  // 軀幹座標（髖為原點）
  g.save(); g.rotate(rad(P.lean || 0));
  arm(...P.armF, true, o.handF || 'fist');
  g.restore();
  leg(...P.legF, true);
  leg(...P.legN, false);
  g.save(); g.rotate(rad(P.lean || 0));
  const br = P.breath || 0;
  g.scale(1 + br * 0.012, 1 + br * 0.02);
  // 衣服
  if (day) {
    const torso = g2 => { g2.beginPath(); g2.moveTo(36, 6); g2.quadraticCurveTo(44, -60, 34, -124); g2.quadraticCurveTo(28, -146, 14, -152); g2.lineTo(-14, -152); g2.quadraticCurveTo(-38, -140, -38, -100); g2.lineTo(-36, 6); g2.closePath(); };
    leather(g, torso, pal.shirt, 10, g2 => {
      // 太陽紋（深線刻）
      g2.strokeStyle = INK; g2.lineWidth = 3;
      g2.beginPath(); g2.arc(4, -84, 14, 0, 7); g2.stroke();
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; g2.beginPath(); g2.moveTo(4 + Math.cos(a) * 20, -84 + Math.sin(a) * 20); g2.lineTo(4 + Math.cos(a) * 29, -84 + Math.sin(a) * 29); g2.stroke(); }
      g2.fillStyle = INK; g2.fillRect(-40, -12, 84, 9); // 皮帶
      g2.fillStyle = pal.trim; g2.fillRect(14, -12, 12, 9);
      for (let k = 0; k < 3; k++) { g2.beginPath(); g2.arc(30, -110 + k * 28, 3, 0, 7); g2.fill(); }
    });
    // 領子
    leather(g, g2 => { g2.beginPath(); g2.moveTo(-12, -152); g2.lineTo(2, -130); g2.lineTo(16, -152); g2.lineTo(26, -136); g2.lineTo(6, -122); g2.lineTo(-20, -138); g2.closePath(); }, pal.trim, 5);
  } else {
    const torso = g2 => { g2.beginPath(); g2.moveTo(40, 8); g2.quadraticCurveTo(50, -60, 38, -126); g2.quadraticCurveTo(30, -150, 12, -154); g2.lineTo(-18, -152); g2.quadraticCurveTo(-46, -140, -46, -96); g2.lineTo(-44, 8); g2.closePath(); };
    // 帽兜（背後一團）
    leather(g, g2 => { g2.beginPath(); g2.ellipse(-26, -150, 30, 22, -0.3, 0, 7); }, far(pal.shirt), 8);
    leather(g, torso, pal.shirt, 10, g2 => {
      g2.strokeStyle = INK; g2.lineWidth = 3;
      g2.beginPath(); g2.moveTo(-26, -24); g2.lineTo(-20, -62); g2.lineTo(30, -62); g2.lineTo(40, -24); g2.stroke(); // 口袋
      g2.fillStyle = INK; g2.fillRect(-48, -8, 96, 12); // 下擺
      g2.strokeStyle = pal.trim; g2.lineWidth = 2;
      for (let x = -40; x < 44; x += 7) { g2.beginPath(); g2.moveTo(x, -6); g2.lineTo(x, 2); g2.stroke(); }
      // 月亮紋
      g2.fillStyle = pal.trim; g2.beginPath(); g2.arc(4, -98, 14, 0, 7); g2.fill();
      g2.fillStyle = pal.shirt; g2.beginPath(); g2.arc(11, -103, 12, 0, 7); g2.fill();
      g2.strokeStyle = INK; g2.lineWidth = 2; g2.beginPath(); g2.arc(4, -98, 14, 0, 7); g2.stroke();
      // 帽繩
      g2.strokeStyle = pal.trim; g2.lineWidth = 3;
      g2.beginPath(); g2.moveTo(18, -146); g2.quadraticCurveTo(24, -120, 20 + (P.cord || 0), -104); g2.stroke();
      g2.beginPath(); g2.moveTo(26, -142); g2.quadraticCurveTo(32, -118, 30 + (P.cord || 0) * 1.3, -100); g2.stroke();
    });
  }
  rivet(g, 0, 0, 7);
  // 頭
  g.save(); g.translate(6, -150); g.rotate(rad(P.head || 0));
  head(g, o, day, pal);
  mark('neck', 0, -10);
  mark('top', 36, -120);
  g.restore();
  rivet(g, 6, -150, 6);
  g.restore();
  // 近側手臂
  g.save(); g.rotate(rad(P.lean || 0));
  arm(...P.armN, false, o.handN || 'fist');
  g.restore();
  g.restore();
  return anchors;
}

// 頭：側臉「空臉」──臉部近乎透光，只留細輪廓；頭髮、眼鏡、表情可調
function head(g, o, day, pal) {
  const mouth = o.mouth || 0, sp = o.spikes || 0, brow = o.brow || 0, look = o.look || 0;
  const jaw = mouth * 9;
  const face = g2 => {
    g2.beginPath();
    g2.moveTo(-20, 2);
    g2.bezierCurveTo(-44, -20, -50, -80, -22, -108);
    g2.bezierCurveTo(4, -128, 46, -118, 54, -86);
    g2.lineTo(58, -70);
    g2.quadraticCurveTo(62, -62, 76, -50);   // 鼻
    g2.quadraticCurveTo(72, -42, 60, -42);
    g2.lineTo(61, -36);
    g2.quadraticCurveTo(58, -32 + jaw * 0.3, 60, -30 + jaw * 0.6);
    g2.quadraticCurveTo(60, -14 + jaw, 46, -10 + jaw);   // 下巴
    g2.quadraticCurveTo(30, -6 + jaw * 0.6, 20, 2);
    g2.closePath();
  };
  leather(g, face, pal.skin, 7);
  // 嘴
  g.strokeStyle = INK; g.lineCap = 'round';
  if (mouth > 0.15) { g.fillStyle = INK; g.beginPath(); g.ellipse(55, -32 + jaw * 0.5, 5, 2 + jaw * 0.45, 0, 0, 7); g.fill(); }
  else { g.lineWidth = 3; g.beginPath(); g.moveTo(52, -33); g.lineTo(59, -33 + (o.mode === 'night' ? 1.5 : -1)); g.stroke(); }
  // 耳
  g.lineWidth = 4; g.beginPath(); g.arc(-2, -56, 10, -1.2, 1.9); g.stroke();
  // 頭髮：白天整齊、半夜亂翹；spikes 讓髮梢豎起（驚嚇）
  const hair = g2 => {
    g2.beginPath();
    g2.moveTo(-26, -20);
    g2.bezierCurveTo(-52, -50, -50, -104, -18, -122);
    if (day) {
      g2.bezierCurveTo(10, -140 - sp * 14, 50, -132 - sp * 10, 58, -100);
      g2.quadraticCurveTo(48, -98, 40, -104);
      g2.quadraticCurveTo(30, -92, 14, -96);
      g2.quadraticCurveTo(-2, -88, -6, -70);
    } else {
      const s = 1 + sp * 0.45;
      g2.lineTo(-30, -146 * (0.82 + 0.18 * s)); g2.lineTo(-4, -128);
      g2.lineTo(8, -158 * (0.8 + 0.2 * s)); g2.lineTo(22, -130);
      g2.lineTo(42, -150 * (0.82 + 0.18 * s)); g2.lineTo(44, -122);
      g2.lineTo(70, -126 * (0.85 + 0.15 * s)); g2.lineTo(54, -104);
      g2.lineTo(44, -100); g2.lineTo(36, -110); g2.lineTo(24, -94); g2.lineTo(10, -102); g2.lineTo(-4, -74);
    }
    g2.quadraticCurveTo(-18, -54, -14, -30);
    g2.closePath();
  };
  g.fillStyle = INK; hair(g); g.fill();
  // 頭髮上的亮刻髮絲
  g.save(); hair(g); g.clip();
  g.strokeStyle = 'rgba(239,220,182,0.75)'; g.lineWidth = 2;
  for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-34 + k * 6, -40 - k * 4); g.quadraticCurveTo(-36 + k * 10, -96 - k * 3, -4 + k * 12, -116 + k * 2); g.stroke(); }
  g.restore();
  // 眉
  g.strokeStyle = INK; g.lineWidth = 4.5;
  const by = -84 - brow * 9;
  g.beginPath(); g.moveTo(32, by + (day ? 0 : 3)); g.quadraticCurveTo(42, by - 4, 54, by + (o.eye === 'squint' ? 4 : 0)); g.stroke();
  // 眼鏡（兩人都有，同一副）：鏡片鏤空
  const ex = 43, ey = -64;
  g.fillStyle = '#fff8e8'; g.beginPath(); g.arc(ex, ey, 15, 0, 7); g.fill();
  // 眼睛
  g.fillStyle = INK; g.strokeStyle = INK;
  const px = ex + 3 + look * 4;
  if (o.eye === 'wide') {
    g.lineWidth = 2.5; g.beginPath(); g.ellipse(ex + 2, ey, 8, 9, 0, 0, 7); g.stroke();
    g.beginPath(); g.arc(px, ey + 1, 3.2, 0, 7); g.fill();
  } else if (o.eye === 'sleepy') {
    g.beginPath(); g.ellipse(px, ey + 3, 5, 3.5, 0, 0, 7); g.fill();
    g.lineWidth = 3.5; g.beginPath(); g.moveTo(ex - 8, ey + 0); g.quadraticCurveTo(ex + 2, ey - 3, ex + 11, ey + 1); g.stroke();
  } else if (o.eye === 'closed') {
    g.lineWidth = 3.5; g.beginPath(); g.moveTo(ex - 7, ey + 2); g.quadraticCurveTo(ex + 2, ey + 6, ex + 10, ey + 2); g.stroke();
  } else if (o.eye === 'squint') {
    g.lineWidth = 3.5; g.beginPath(); g.moveTo(ex - 7, ey - 1); g.lineTo(ex + 10, ey + 1); g.stroke();
    g.beginPath(); g.arc(px, ey + 2, 3, 0, 7); g.fill();
  } else {
    g.beginPath(); g.ellipse(px, ey, 5, 6.5, 0, 0, 7); g.fill();
    g.fillStyle = '#fff8e8'; g.beginPath(); g.arc(px + 1.5, ey - 2.5, 1.6, 0, 7); g.fill();
  }
  // 黑眼圈（半夜）
  if (!day) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(ex + 1, ey + 10, 8, 0.3, 2.6); g.stroke(); g.beginPath(); g.arc(ex + 1, ey + 14, 6, 0.5, 2.4); g.stroke(); }
  // 鏡框、鏡腳
  g.strokeStyle = INK; g.lineWidth = 4.5; g.beginPath(); g.arc(ex, ey, 15, 0, 7); g.stroke();
  g.lineWidth = 3.5; g.beginPath(); g.moveTo(ex - 15, ey - 2); g.lineTo(4, -60); g.stroke();
  g.beginPath(); g.moveTo(ex + 15, ey - 3); g.lineTo(62, -66); g.stroke();
}

// 驚嚇刻痕：頭旁三道小尖刺（皮影的剪紙符號），u 0..1 控制彈出
function surprise(g, p, dir, u) {
  if (!p || u <= 0 || u >= 1.2) return;
  const k = Math.min(1, u * 1.6), sc = 1 + 0.25 * Math.sin(Math.min(1, u) * Math.PI);
  g.save(); g.translate(p.x, p.y); g.scale(dir * sc, sc); g.globalAlpha = Math.min(1, (1.2 - u) * 3);
  g.fillStyle = INK;
  for (const a of [-60, -25, 10]) {
    g.save(); g.rotate(rad(a)); g.translate(0, -30 - 14 * k);
    g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, -30 * k); g.lineTo(5, 0); g.closePath(); g.fill();
    g.restore();
  }
  g.restore();
}
// 飛蛾：在燈與紙幕之間飛，影子大而糊
function moth(g, t, t0, t1, x0, x1, y0) {
  if (t < t0 || t > t1) return;
  const u = (t - t0) / (t1 - t0);
  const x = lerp(x0, x1, u) + 60 * Math.sin(u * 9), y = y0 + 50 * Math.sin(u * 6.3) + 20 * Math.sin(u * 23);
  const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 38));
  g.save(); g.translate(x, y); g.rotate(Math.sin(u * 9) * 0.3); g.filter = 'blur(4px)'; g.fillStyle = 'rgba(40,24,12,0.7)';
  g.beginPath(); g.ellipse(0, 0, 6, 16, 0, 0, 7); g.fill();
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 22 * flap, -4, 24 * flap, 15, d * 0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(d * 14 * flap, 12, 14 * flap, 10, d * 0.8, 0, 7); g.fill(); }
  g.restore();
}

// 操縱桿：從錨點往下伸出幕外
function rods(g, pts, lean = 0) {
  g.strokeStyle = 'rgba(29,18,10,0.82)'; g.lineCap = 'round';
  for (const p of pts) {
    if (!p) continue;
    g.lineWidth = 3.2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + lean + (p.x - 960) * 0.08, SCR.y + SCR.h + 40); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(p.x, p.y, 4.5, 0, 7); g.fill();
  }
}

// ---------- 戲台框（靜態部分快取） ----------
function stageFrame() {
  const c = mk(), g = c.getContext('2d'), R = rng(5);
  g.save();
  g.beginPath(); g.rect(0, 0, W, H); g.rect(SCR.x, SCR.y, SCR.w, SCR.h); g.clip('evenodd');
  const wood = g.createLinearGradient(0, 0, 0, H);
  wood.addColorStop(0, '#3b2213'); wood.addColorStop(0.85, '#2b180d'); wood.addColorStop(1, '#1c0f07');
  g.fillStyle = wood; g.fillRect(0, 0, W, H);
  // 木紋
  for (let i = 0; i < 260; i++) {
    const y = R() * H, x = R() * W, l = 80 + R() * 400;
    g.strokeStyle = `rgba(${R() < 0.5 ? '15,8,3' : '110,70,40'},${0.12 + R() * 0.15})`; g.lineWidth = 1 + R() * 1.5;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y + R() * 6 - 3, x + l * 0.6, y + R() * 6 - 3, x + l, y); g.stroke();
  }
  // 側柱與下樑的刻線
  g.strokeStyle = 'rgba(200,150,90,0.25)'; g.lineWidth = 2;
  g.strokeRect(14, 14, SCR.x - 28 + 0, H - 28);
  g.strokeRect(W - SCR.x + 14, 14, SCR.x - 28, H - 28);
  g.strokeRect(SCR.x + 24, SCR.y + SCR.h + 22, SCR.w - 48, H - SCR.y - SCR.h - 44);
  // 下樑上方的光溢出
  const spill = g.createLinearGradient(0, SCR.y + SCR.h, 0, SCR.y + SCR.h + 90);
  spill.addColorStop(0, 'rgba(255,190,110,0.22)'); spill.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = spill; g.fillRect(0, SCR.y + SCR.h, W, 90);
  g.restore();
  // 紙幕內緣暗角（框的陰影）
  g.save(); g.beginPath(); g.rect(SCR.x, SCR.y, SCR.w, SCR.h); g.clip();
  const edges = [[SCR.x, 0, 1, 0], [SCR.x + SCR.w, 0, -1, 0], [0, SCR.y, 0, 1], [0, SCR.y + SCR.h, 0, -1]];
  for (const [x, y, dx, dy] of edges) {
    const gr = dx ? g.createLinearGradient(x, 0, x + dx * 70, 0) : g.createLinearGradient(0, y, 0, y + dy * 70);
    gr.addColorStop(0, 'rgba(20,10,4,0.55)'); gr.addColorStop(1, 'rgba(20,10,4,0)');
    g.fillStyle = gr; g.fillRect(SCR.x, SCR.y, SCR.w, SCR.h);
  }
  g.restore();
  // 紅布幔（扇形下緣、金邊、褶）
  const vb = 92;
  const val = g2 => { g2.beginPath(); g2.moveTo(0, 0); g2.lineTo(W, 0); g2.lineTo(W, vb - 30); const n = 12; for (let i = n; i >= 0; i--) { const x = i / n * W; if (i < n) g2.quadraticCurveTo(x + W / n / 2, vb + 22, x, vb - 30); } g2.lineTo(0, 0); g2.closePath(); };
  const red = g.createLinearGradient(0, 0, 0, vb + 20);
  red.addColorStop(0, '#5e1010'); red.addColorStop(1, '#8e1d17');
  g.fillStyle = red; val(g); g.fill();
  g.save(); val(g); g.clip();
  for (let x = 0; x < W; x += 40) { const gr = g.createLinearGradient(x, 0, x + 40, 0); gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(0.5, 'rgba(255,120,90,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)'); g.fillStyle = gr; g.fillRect(x, 0, 40, vb + 30); }
  g.restore();
  g.strokeStyle = '#c9933f'; g.lineWidth = 5; val(g); g.stroke();
  g.strokeStyle = '#e5b860'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 22); g.lineTo(W, 22); g.stroke();
  // 布幔上的金色圓紋
  g.fillStyle = 'rgba(229,184,96,0.85)';
  for (let i = 0; i < 12; i++) { const x = (i + 0.5) / 12 * W; g.beginPath(); g.arc(x, 56, 7, 0, 7); g.fill(); g.strokeStyle = 'rgba(229,184,96,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, 56, 14, 0, 7); g.stroke(); }
  // 布幔投在紙幕上的陰影
  g.save(); g.beginPath(); g.rect(SCR.x, SCR.y, SCR.w, SCR.h); g.clip(); g.translate(0, 16); g.filter = 'blur(10px)'; g.fillStyle = 'rgba(20,8,4,0.45)'; val(g); g.fill(); g.restore();
  g.fillStyle = red; val(g); g.fill(); g.strokeStyle = '#c9933f'; g.lineWidth = 5; val(g); g.stroke();
  g.save(); val(g); g.clip();
  for (let x = 0; x < W; x += 40) { const gr = g.createLinearGradient(x, 0, x + 40, 0); gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(0.5, 'rgba(255,120,90,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)'); g.fillStyle = gr; g.fillRect(x, 0, 40, vb + 30); }
  g.restore();
  g.strokeStyle = '#e5b860'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 22); g.lineTo(W, 22); g.stroke();
  g.fillStyle = 'rgba(229,184,96,0.85)';
  for (let i = 0; i < 12; i++) { const x = (i + 0.5) / 12 * W; g.beginPath(); g.arc(x, 56, 7, 0, 7); g.fill(); g.strokeStyle = 'rgba(229,184,96,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, 56, 14, 0, 7); g.stroke(); }
  return c;
}
// 角落流蘇（會晃）
function tassel(g, x, y, t, ph) {
  const a = Math.sin(t * 1.7 + ph) * 0.06 + Math.sin(t * 3.1 + ph * 2) * 0.02;
  g.save(); g.translate(x, y); g.rotate(a);
  g.strokeStyle = '#c9933f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 40); g.stroke();
  g.fillStyle = '#d9a64c'; g.beginPath(); g.arc(0, 46, 9, 0, 7); g.fill();
  g.fillStyle = '#a01f19'; g.beginPath(); g.moveTo(-10, 52); g.lineTo(10, 52); g.lineTo(14, 112); g.lineTo(-14, 112); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5; for (let k = -10; k <= 10; k += 4) { g.beginPath(); g.moveTo(k * 0.8, 56); g.lineTo(k * 1.2, 110); g.stroke(); }
  g.restore();
}

// 掛牌：時間地點（掛在布幔下，微微晃）
function placard(g, text, t, x = 120, y = 70) {
  const a = Math.sin(t * 1.3) * 0.012;
  g.save(); g.translate(x + 170, y); g.rotate(a); g.translate(-170, 0);
  g.strokeStyle = '#c9933f'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(60, 0); g.lineTo(70, 42); g.moveTo(280, 0); g.lineTo(270, 42); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(8, 48, 340, 70, 8); g.fill();
  const wd = g.createLinearGradient(0, 40, 0, 110); wd.addColorStop(0, '#d9b787'); wd.addColorStop(1, '#b38a57');
  g.fillStyle = wd; g.beginPath(); g.roundRect(0, 40, 340, 70, 8); g.fill();
  g.strokeStyle = '#5a3a1e'; g.lineWidth = 3; g.beginPath(); g.roundRect(6, 46, 328, 58, 5); g.stroke();
  g.fillStyle = '#3a2210'; g.font = `700 36px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 170, 76);
  g.restore();
}

// 字幕：刻在下樑上；說話人用日/夜小牌
function subtitle(g, who, side, text, alpha) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha;
  const cy = SCR.y + SCR.h + (H - SCR.y - SCR.h) / 2 + 2;
  g.font = `700 54px ${SERIF}`;
  const tw = g.measureText(text).width;
  g.font = `700 34px ${SANS}`;
  const nw = g.measureText(who).width;
  const tagW = nw + 76, gap = 26, total = tagW + gap + tw;
  let x = W / 2 - total / 2;
  // 名牌
  const day = side === 'day';
  g.fillStyle = day ? '#e8a43c' : '#4f60b0';
  g.beginPath(); g.roundRect(x, cy - 30, tagW, 60, 30); g.fill();
  g.strokeStyle = day ? '#fff0cf' : '#b9c3ec'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x + 5, cy - 25, tagW - 10, 50, 25); g.stroke();
  // 日或月小圖
  g.fillStyle = day ? '#fff4d6' : '#e8edff';
  if (day) { g.beginPath(); g.arc(x + 32, cy, 9, 0, 7); g.fill(); g.strokeStyle = '#fff4d6'; g.lineWidth = 2.5; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(x + 32 + Math.cos(a) * 13, cy + Math.sin(a) * 13); g.lineTo(x + 32 + Math.cos(a) * 18, cy + Math.sin(a) * 18); g.stroke(); } }
  else { g.beginPath(); g.arc(x + 32, cy, 13, 0, 7); g.fill(); g.fillStyle = '#4f60b0'; g.beginPath(); g.arc(x + 39, cy - 5, 11, 0, 7); g.fill(); }
  g.fillStyle = day ? '#2a1606' : '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(who, x + 56, cy + 1);
  // 台詞
  x += tagW + gap;
  g.font = `700 54px ${SERIF}`;
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(text, x + 3, cy + 5);
  g.fillStyle = '#fbeed2'; g.fillText(text, x, cy + 2);
  g.restore();
}

// ---------- 快取 ----------
let C = null;
function cache() {
  if (C) return C;
  C = { lit: screenLight(true), far: farMountains(), ground: groundLayer(), fg: foreground(), frame: stageFrame(), trans: mk(), light: mk() };
  return C;
}

// ---------- 分鏡：時間軸 ----------
function nightPose(t) {
  // 1.0–3.55 走上山；3.55 停；3.8–4.2 伸手按石頭；4.45 被嚇到
  const walkU = ss(1.0, 3.6, t);
  const x = lerp(-140, 624, 1 - Math.pow(1 - walkU, 1.6));
  const walking = t > 1.0 && t < 3.6;
  const ph = (x / 62) * Math.PI;                // 步伐相位跟著距離走
  const amp = walking ? 24 * (1 - ss(3.2, 3.6, t)) : 0;
  const reach = ss(3.75, 4.2, t);
  const shock = ss(4.42, 4.55, t);
  const breath = Math.sin(t * 2.6) * 0.6;
  const lean = lerp(14, 8, reach) + (walking ? Math.sin(ph * 2) * 1.5 : 0) - shock * 9 + jolt(t, 4.42, 4, 14, 4);
  const pose = {
    lean,
    head: lerp(22, 6, ss(3.4, 3.8, t)) - shock * 18 + jolt(t, 4.42, -6, 12, 4) + Math.sin(t * 1.1) * 1.2,
    lift: (walking ? Math.abs(Math.sin(ph)) * 7 : 0) + jolt(t, 4.42, 10, 13, 5) * (t > 4.42 ? 1 : 0),
    legN: [Math.sin(ph) * amp + 4, Math.max(0, -Math.cos(ph)) * -amp * 1.2 - 6],
    legF: [-Math.sin(ph) * amp + 4, Math.max(0, Math.cos(ph)) * -amp * 1.2 - 6],
    armN: [lerp(lerp(28, 40, ss(1, 1.4, t)), 78, reach) + (walking ? 0 : 0), lerp(lerp(70, 104, ss(1, 1.4, t)), 6, reach)],
    armF: [lerp(-Math.sin(ph) * amp * 0.5 + 4, 72, reach), lerp(18, 10, reach)],
    breath, cord: Math.sin(ph * 2) * 3 + jolt(t, 4.42, 6, 10, 3),
  };
  // 被嚇到時兩手往回縮一點
  pose.armN[0] -= shock * 14; pose.armF[0] -= shock * 10;
  const blink = (t > 6.55 && t < 6.75);
  return {
    x, pose,
    eye: blink ? 'closed' : (t > 4.42 ? 'wide' : 'sleepy'),
    look: t > 7.0 ? -ss(7.0, 7.3, t) * 1.0 : 0.3,
    brow: shock * 1,
    spikes: ss(4.42, 4.6, t) * (1 - 0.6 * ss(5.4, 6.4, t)),
    mouth: t > 4.45 ? 0.55 * ss(4.45, 4.6, t) * (1 - ss(6.2, 6.8, t)) : 0,
    handN: reach > 0.5 ? 'flat' : 'phone', handF: reach > 0.5 ? 'flat' : 'fist',
  };
}
function dayPose(t) {
  // 0–3.8 蹲在樹叢後偷看；3.85–4.05 再壓低（預備）；4.05–4.45 站起；4.45 愣住；5.05 指向對方並說話
  const peek = Math.sin(t * 0.9) * 0.5 + 0.5;
  const duck = ss(0.85, 1.15, t) * (1 - ss(3.75, 3.85, t)) * 0.35;           // 聽到聲音，縮下去一點
  const prep = ss(3.85, 4.05, t) * (1 - ss(4.05, 4.2, t));
  let up = ss(4.05, 4.45, t); up = up + jolt(t, 4.45, 0.06, 13, 6);
  const crouchHip = lerp(108, 10, clamp(up)) + prep * 14 + duck * 14;
  const crouchKnee = lerp(-128, -16, clamp(up)) - prep * 14 - duck * 14;
  const pointPrep = ss(5.0, 5.15, t) * (1 - ss(5.15, 5.45, t));
  const point = ss(5.15, 5.45, t);
  const talk = t > 5.0 && t < 7.4;
  const syl = talk ? Math.abs(Math.sin((t - 5.0) * 23)) * (0.55 + 0.45 * vnoise(t * 6, 3)) : 0;
  const breath = Math.sin(t * 2.2 + 1) * (1 + ss(4.4, 4.8, t) * 0.8);
  const tremble = point * Math.sin(t * 31) * 0.8;
  return {
    x: 1405,
    pose: {
      lean: lerp(30, 4, clamp(up)) - jolt(t, 4.45, 6, 12, 4) + duck * 6 + point * 6,
      head: lerp(-14, 0, clamp(up)) + Math.sin(t * 0.9) * 4 * (1 - clamp(up)) - ss(4.45, 4.6, t) * 6,
      lift: 0,
      legN: [crouchHip, crouchKnee], legF: [crouchHip - 6, crouchKnee + 4],
      armN: [lerp(lerp(52, 30, clamp(up)), 88, point) - pointPrep * 24 + tremble, lerp(lerp(82, 30, clamp(up)), 2, point) + pointPrep * 30],
      armF: [lerp(40, 14, clamp(up)) - ss(4.45, 4.6, t) * 8, lerp(70, 28, clamp(up))],
      breath,
    },
    eye: t > 4.42 ? 'wide' : (t < 1.5 ? 'squint' : 'open'),
    look: t < 1.0 ? lerp(-0.4, 0.6, peek) : 0.8,
    brow: ss(4.42, 4.6, t) * (1 - 0.5 * ss(5.0, 5.5, t)) + (t < 1.5 ? -0.3 : 0),
    spikes: ss(4.42, 4.6, t) * (1 - ss(5.2, 6.0, t)),
    mouth: syl,
    handN: point > 0.5 ? 'point' : 'fist',
  };
}

export async function draw(ctx, t) {
  const c = cache();
  const flick = 0.035 * (vnoise(t * 7, 1) - 0.5) + 0.02 * (vnoise(t * 19, 2) - 0.5);

  // 1) 光層：底光 + 月亮星星 + 油燈閃爍
  const L = c.light.getContext('2d');
  L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1;
  L.drawImage(c.lit, 0, 0);
  // 鏡頭推近
  const push = 1 + 0.045 * ss(0, 8, t) + 0.018 * ss(4.42, 4.7, t);
  const fx = 960, fy = 560;
  L.save(); L.translate(fx, fy); L.scale(push * 0.6 + 0.4, push * 0.6 + 0.4); L.translate(-fx, -fy);   // 月亮在遠處，推得少
  moonAndStars(L, t);
  L.restore();
  L.fillStyle = flick > 0 ? `rgba(255,220,160,${flick * 2})` : `rgba(10,5,0,${-flick * 3})`;
  L.fillRect(0, 0, W, H);

  // 2) 透光層：所有剪影
  const T = c.trans.getContext('2d');
  T.setTransform(1, 0, 0, 1, 0, 0); T.globalAlpha = 1; T.filter = 'none';
  T.fillStyle = '#fff'; T.fillRect(0, 0, W, H);
  const cam = (k) => { const s = 1 + (push - 1) * k; T.setTransform(s, 0, 0, s, fx - fx * s, fy - fy * s); };
  cam(0.5);
  cloud(T, 1560 - t * 22, 250, 1.0, 0.9);
  cloud(T, 520 - t * 14, 170, 0.75, 0.8);
  T.drawImage(c.far, 0, 0);
  cam(1);
  T.drawImage(c.ground, 0, 0);
  // 石頭：被手一碰會晃一下
  const wob = jolt(t, 4.18, 0.9, 11, 3.5);
  const bx = 950, by = gy(950) + 14;
  boulder(T, { x: bx, y: by, rot: wob, scale: 1.08 });
  const N = nightPose(t), D = dayPose(t);
  const aN = zhe(T, { x: N.x, y: gy(N.x), face: 1, s: 1.0, mode: 'night', ...N });
  const aD = zhe(T, { x: D.x, y: gy(D.x), face: -1, s: 1.0, mode: 'day', ...D });
  shrub(T, 1335, gy(1335) + 10, 1.45, Math.sin(t * 1.3) * 2 + jolt(t, 4.1, 6, 10, 3));
  // 操縱桿
  const camM = T.getTransform();
  T.setTransform(1, 0, 0, 1, 0, 0);
  rods(T, [aN.neck, aN.handN, aN.handF], -20);
  rods(T, [aD.neck, aD.handN], 30);
  const bt = camM.transformPoint(new DOMPoint(bx + 10, by - 40));
  rods(T, [bt], 0);
  // 驚嚇刻痕
  surprise(T, aN.top, 1, (t - 4.44) / 0.9);
  surprise(T, aD.top, -1, (t - 4.47) / 0.9);
  // 飛蛾影子
  moth(T, t, 0.1, 2.8, 1650, 1050, 330);
  moth(T, t, 5.6, 8.0, 260, 760, 260);
  // 前景（靠燈，最糊，視差最大）
  cam(1.6);
  T.save(); T.translate(Math.sin(t * 0.8) * 4, 0); T.drawImage(c.fg, 0, 0); T.restore();
  T.setTransform(1, 0, 0, 1, 0, 0);

  // 3) 合成：光 × 透光
  ctx.drawImage(c.light, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(c.trans, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  // 手機的冷光（加光）
  if (aN.phone) {
    const p = aN.phone, a = 0.32 + 0.05 * Math.sin(t * 9);
    const gl = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 170);
    gl.addColorStop(0, `rgba(120,200,255,${a})`); gl.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(p.x - 180, p.y - 180, 360, 360);
  }
  // 石頭刻字透出的暖光
  const tg = ctx.createRadialGradient(bx, by - 150, 30, bx, by - 150, 260);
  tg.addColorStop(0, `rgba(255,190,110,${0.10 + flick})`); tg.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = tg; ctx.fillRect(bx - 270, by - 420, 540, 540);
  ctx.globalCompositeOperation = 'source-over';

  // 4) 戲台框、流蘇、掛牌、字幕
  ctx.drawImage(c.frame, 0, 0);
  tassel(ctx, 40, 84, t, 0); tassel(ctx, W - 40, 84, t, 1.7);
  placard(ctx, '凌晨 3:00 · 山頂', t, 110, 78);
  const sa = ss(4.85, 5.1, t);
  subtitle(ctx, '白天的阿哲', 'day', '「你為什麼每天晚上都把它推回來？」', sa);
}
