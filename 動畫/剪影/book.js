// 繪本的畫面：draw(c, 頁碼)。多數頁面取動畫裡的一刻，靜態看不懂的（封面、題獻、P7、P9、P11、版權頁）重新構圖。文字由 ../../繪本/book.py 排
import * as L from './lib.js';
import { scene, peak, snooze, TITLE } from './film.js';
const { W, H, INK, PAPER, GOLD, SERIF, sky, land, stone, pushing, disc, halo, carve, seg } = L;
export const duration = 24;
const hush = (c, x, y, w, h, col, a = .96) => { c.save(); c.filter = 'blur(26px)'; c.globalAlpha = a; c.fillStyle = col; c.fillRect(x, y, w, h); c.restore(); }; // 把放字的地方斑點壓掉
const at = (t, ...h) => c => { scene(c, t); h.forEach(p => hush(c, ...p)); };
const PAGES = {
  1: at(4.3),
  2: c => { sky(c, false); land(c, () => 700, true, 0, { top: 860, k: .7 }); stone(c, 960, 700 - 66, 70, .4, false); },
  3: at(11.4), 4: at(17.0), 5: at(23, [100, 890, 780, 170, INK]), 6: at(32.2), 7: at(38.5),
  8: c => { sky(c, false); [[1800, 470, .30], [1655, 300, .55], [1490, 140, 1]].forEach(([x, y, a], i) => { c.globalAlpha = a; disc(c, x, y, 92, GOLD); c.globalAlpha = 1; }); land(c, peak, true, 0, { top: 420 }); [330, 660, 990].forEach((x, i) => { const s = -.4906, r = 74; pushing(c, x, peak(x) + 6, r, s, .3 + i * .21, .5 + i * .15, false, .6); stone(c, x + Math.sin(s) * r * .97, peak(x) + 6 - Math.cos(s) * r * .97, r, x / r, false); }); },
  9: at(50.5),
  10: c => { L.setup(); snooze(c, 5.86, 5.86); [[7, .22], [8, .34], [9.5, .5]].forEach(([v, a]) => { const g = (90 - (v - 12) * 16) * Math.PI / 180; c.globalAlpha = a; disc(c, 960 - Math.cos(g) * 860, 262 - Math.sin(g) * 165, 78, GOLD); c.globalAlpha = 1; }); },
  11: at(66.2), 12: c => { c.fillStyle = INK; c.fillRect(0, 0, W, H); c.save(); c.translate(W * .07, 14); c.scale(.86, .86); scene(c, 74.7); c.restore(); },
  13: at(80.7, [1010, 400, 820, 260, INK]), 14: at(88.2), 15: at(96.2), 16: at(103.2, [90, 70, 800, 150, INK]), 17: at(113.8), 18: at(122.2), 19: at(131.5), 20: at(137.4), 21: at(145.4), 22: at(154.75), 23: at(168.6),
  24: c => { c.fillStyle = INK; c.fillRect(0, 0, W, H); stone(c, 470, 540, 215, .3, true); } };
export function draw(c, n) { L.opt.sub = false; L.opt.hq = 1.5; L.setup(); PAGES[Math.round(n)](c); c.globalAlpha = 1; L.paper(c); }
