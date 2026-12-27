#!/usr/bin/env python3
"""《日夜的我們》配樂：全部用程式合成，沒有取樣別人的音檔。  python3 score.py 輸出.wav
每秒一拍（60 BPM），時間就是影片的秒數，鏡頭都從整數秒開始，所以拍子會對上畫面。
白天的動機往上走（D E F A），半夜的動機是同樣四個音倒過來往下走（A F E D）；P15 兩條同時出現，P18 之後才合在一起。
"""
import sys, wave, numpy as np
SR, LEN, END = 48000, 182, 179; N = SR * LEN; rng = np.random.default_rng(37)
dry, wet = np.zeros((N, 2), np.float32), np.zeros((N, 2), np.float32)
NAME = {n: i for i, n in enumerate('C C# D Eb E F F# G Ab A Bb B'.split())}
def hz(n): return 440 * 2 ** ((NAME[n[:-1]] + 12 * (int(n[-1]) + 1) - 69) / 12)
def put(x, t, g=1., pan=0., send=.35):
    i = int(t * SR); x = x[:max(0, N - i)]
    if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
    dry[i:i + len(x)] += (x * g).astype(np.float32); wet[i:i + len(x)] += (x * g * send).astype(np.float32)
def T(d): return np.arange(int(d * SR)) / SR
def fade(x, a, r):
    n, m = max(1, int(a * SR)), max(1, int(r * SR)); w = np.ones(len(x)); n, m = min(n, len(x)), min(m, len(x)); w[:n] *= .5 - .5 * np.cos(np.pi * np.arange(n) / n); w[-m:] *= .5 + .5 * np.cos(np.pi * np.arange(m) / m); return x * (w if x.ndim == 1 else w[:, None])
TB = {}
def table(f, cut):  # 一個週期的鋸齒波，高頻慢慢收掉
    k = (round(f, 1), cut)
    if k not in TB: h = np.arange(1, max(2, int(min(9000, cut * 5) / f)) + 1); p = np.arange(2049) / 2048 * 2 * np.pi; TB[k] = (np.sin(np.outer(p, h)) * (1 / h / (1 + (h * f / cut) ** 2.2))).sum(1)
    return TB[k]
def osc(f, d, cut, vib=0, det=0):
    t = T(d); ph = f * 2 ** (det / 1200) * t + rng.random()
    if vib: ph = ph + f * vib * np.sin(2 * np.pi * (4.6 + rng.random() * .8) * t + rng.random() * 6) * np.minimum(1, t / 1.2) / 30
    x = (ph % 1) * 2048; i = x.astype(int); w = table(f, cut); return w[i] + (w[i + 1] - w[i]) * (x - i)

# ---------- 樂器 ----------
def pad(notes, t, d, g=.05, cut=700, a=1.6, r=2.2, send=.6):
    for n in notes.split():
        f = hz(n); L, R = (sum(osc(f, d + r, cut, .003, c) for c in cs) for cs in ((-9, 2, 11), (-12, -3, 7))); put(fade(np.stack([L, R], 1), a, r), t, g / 3, send=send)
def strings(notes, t, d, g=.05, cut=1700, a=.9, r=1.4, swell=0):
    for n in notes.split():
        f = hz(n); L, R = (sum(osc(f, d + r, cut, .011, c) for c in cs) for cs in ((-7, 4, 13), (-13, -2, 8))); x = fade(np.stack([L, R], 1), a, r)
        if swell: x *= (np.linspace(.35, 1, len(x)) ** swell)[:, None]
        put(x, t, g / 3, send=.55)
def piano(n, t, v=.5, d=5, pan=None, send=.4):
    f = hz(n); tt = T(d); x = np.zeros(len(tt)); K = min(16, int(7000 / f))
    for k in range(1, K + 1):
        fk = f * k * np.sqrt(1 + .00035 * k * k); amp = k ** -(1.9 - .8 * v) * np.exp(-fk / 5200); dec = (.35 + f / 900 + .22 * k)
        for c in (-.7, .8): x += amp * np.sin(2 * np.pi * fk * 2 ** (c / 1200) * tt + rng.random() * 6.28) * (.72 * np.exp(-dec * tt * 1.5) + .28 * np.exp(-dec * tt * .42))
    th = np.exp(-tt * 70) * np.convolve(rng.standard_normal(len(tt)), np.ones(60) / 60, 'same') * .5; x = (x * (1 - np.exp(-tt * (260 + 500 * v))) + th) * v
    put(fade(x, .001, .5), t, .16, (NAME[n[:-1]] / 12 + int(n[-1]) - 4) * .22 if pan is None else pan, send)
def bell(n, t, v=.4, d=5, pan=0):
    f = hz(n); tt = T(d); x = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * q) for r, a, q in ((1, 1, .9), (2, .45, 1.5), (3.01, .16, 2.6), (5.4, .07, 5))); put(fade(x * (1 - np.exp(-tt * 400)), .001, .6), t, .075 * v, pan, .9)
def pluck(n, t, v=.4, pan=0, d=1.4, send=.4):
    f = hz(n); tt = T(d); x = sum(k ** -1.35 * np.sin(2 * np.pi * f * k * tt) * np.exp(-tt * (3.2 + 1.7 * k)) for k in range(1, min(12, int(8000 / f)) + 1)); put(fade(x * (1 - np.exp(-tt * 900)), .001, .2), t, .13 * v, pan, send)
def sub(n, t, d, g=.16, a=.3, r=1.2):
    f = hz(n); tt = T(d + r); put(fade(np.sin(2 * np.pi * f * tt) + .28 * np.sin(4 * np.pi * f * tt) + .10 * np.sin(6 * np.pi * f * tt), a, r), t, g, 0, .08)
def tick(t, v=.4, hi=True):
    tt = T(.09); w = rng.standard_normal(len(tt)) * np.exp(-tt * 900); f = 2350 if hi else 1780; x = w * .5 + np.sin(2 * np.pi * f * tt) * np.exp(-tt * 130) * .5 + np.sin(2 * np.pi * f * 1.62 * tt) * np.exp(-tt * 190) * .25; put(x, t, .085 * v, .12 if hi else -.12, .22)
def drum(t, v=.6, f=46):
    tt = T(1.6); ph = 2 * np.pi * (f * tt + 46 / 26 * (1 - np.exp(-26 * tt))); x = np.sin(ph) * np.exp(-tt * 3.6) + np.convolve(rng.standard_normal(len(tt)), np.ones(90) / 90, 'same') * np.exp(-tt * 28) * 1.6; put(fade(x * (1 - np.exp(-tt * 500)), .001, .3), t, .34 * v, 0, .30)
def noise(d, lo, hi):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal((n, 2)), axis=0); f = np.fft.rfftfreq(n, 1 / SR)[:, None]; X *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6); x = np.fft.irfft(X, n, axis=0); return x / x.std()
def rumble(t, d, v=.5, up=False): # 石頭滾動
    x = noise(d, 32, 130); tt = T(d)[:len(x)]; e = np.linspace(.15, 1, len(x)) ** 1.4 if up else np.ones(len(x)); put(fade(x * (e * (.8 + .2 * np.sin(2 * np.pi * 3.1 * tt + 2 * np.sin(tt * 2))))[:, None], .5, .9), t, .055 * v, send=.25)
def air(t, d, v=.3, lo=500, hi=2600): put(fade(noise(d, lo, hi) * (np.linspace(0, 1, int(d * SR)) ** 2)[:, None], .3, .12), t, .03 * v, send=.6)
def reverse(notes, t_end, d, g=.5): # 倒著播的鋼琴，吸進 t_end 那一刻
    global dry, wet; a, b = dry, wet; dry, wet = np.zeros_like(a), np.zeros_like(b)
    for n in notes.split(): piano(n, 0, .7, d, send=0)
    x = dry[:int(d * SR)][::-1].copy(); dry, wet = a, b; put(fade(x, .4, .02), t_end - d, g, send=.8)
def seq(fn, notes, t, step=1., v=.5, **k):
    for i, n in enumerate(notes.split()):
        if n != '-': fn(n, t + i * step, v, **k)

# ---------- 總譜（數字是影片的秒數） ----------
# P1 片頭：空心五度，上下各一個人
pad('D2 A2', 0, 12, .10, 380, 2.5, 3); sub('D2', .5, 11, .09, 2); pad('D3 A3 E4', 1, 5, .045, 800); piano('D3', 1.1, .45); piano('D5', 1.9, .42); piano('A4', 2.7, .34); piano('E5', 3.6, .3)
# P2 早上推石頭：白天的動機往上
seq(piano, 'D4 E4 F4 A4', 6, 1, .52); pad('D3 F3 A3', 6, 3, .05, 900); pad('Bb2 F3 D4', 9, 2, .06, 1000); strings('Bb3 D4 F4', 9, 2, .035); pad('C3 G3 E4', 11, 2, .06, 1100); strings('C4 E4 G4', 11, 1.6, .035); piano('F4', 10, .42); piano('G4', 11, .46); piano('A4', 12, .5); sub('Bb1', 9, 2, .13); sub('C2', 11, 1.6, .13); drum(6, .30); drum(9.3, .5)
# P3 夜裡滑手機：同樣四個音往下，石頭在背後滾走
pad('G2 D3 Bb3', 13, 4, .055, 620); pad('A2 E3 G3', 17, 2.4, .055, 560); seq(bell, 'A5 F5 E5 D5', 14, 1, .55, pan=.25); bell('A5', 18.2, .3, pan=-.3); sub('G1', 13.2, 3.6, .13); rumble(15.4, 4.4, .75, True)
# P4 老師的話變成鳥：音符各飛各的，低音像隔著一層
pad('D3 A3 C4', 20, 6.4, .055, 420); sub('D2', 20, 6, .10)
for i in range(14): pluck(('D6 A5 F5 C6 E5 G5 A5'.split())[(i * 3) % 7], 20.3 + i * .42, .30 - i * .008, (-1) ** i * .55, send=.75)
# P5 打瞌睡：越來越慢、越來越悶
pad('Bb2 F3 A3 D4', 27, 3.4, .06, 520); pad('G2 D3 F3 Bb3', 30.4, 3, .06, 330, 1.2, 2.6); sub('Bb1', 27, 3, .11); sub('G1', 30.4, 3, .11)
for n, t, v in (('A4', 27.2, .36), ('F4', 28.4, .32), ('E4', 29.9, .28), ('D4', 31.8, .24)): piano(n, t, v, 6)
# P6 激勵影片：秒針、撥弦越疊越多
for i in range(7): tick(34 + i, .55 + .05 * i, i % 2 == 0)
for b, (ch, bs) in enumerate((('D4 A4 D5 F5', 'D2'), ('D4 A4 E5 F5', 'D2'), ('F4 A4 C5 F5', 'F2'), ('F4 C5 G5 A5', 'F2'), ('G4 C5 E5 G5', 'C2'), ('Bb4 D5 F5 A5', 'Bb1'), ('C5 E5 G5 C6', 'C2'))):
    for k in range(4): pluck(ch.split()[k], 34 + b + k * .25, .26 + b * .045, (k - 1.5) * .35)
    sub(bs, 34 + b, .75, .09 + b * .012, .02, .2)
strings('D3 A3', 36, 2, .03, 1300, 1.2); strings('C4 E4 G4', 38, 1, .04, 1600, .6); strings('Bb3 D4 F4', 39, 1, .05, 1900, .4, .6); strings('C4 E4 G4 C5', 40, .9, .06, 2300, .3, .3); air(38, 3, .8); drum(38, .35); drum(39, .42); drum(40, .5); drum(40.5, .5)
# P7 三次日出，一次比一次高
for t, ch, top, bs, v in ((41, 'Bb3 D4 F4', 'D5', 'Bb1', .8), (43, 'C4 E4 G4', 'E5', 'C2', .9), (45, 'D4 F4 A4', 'A5', 'D2', 1.)):
    drum(t, .75 * v); strings(ch, t, 1.5, .062 * v, 2100, .12, .7); sub(bs, t, 1.6, .17, .03, .5); piano(top, t, .62 * v); piano(ch.split()[0], t, .5); pluck(top, t + .5, .3); pluck(ch.split()[2][:-1] + '5', t + 1, .28); tick(t, .5); tick(t + 1, .4, False)
# P8 朋友圍著手機：暖，可是低音在往下滑
pad('F3 A3 C4 E4', 47, 3.2, .06, 900, .8); pad('Bb2 F3 A3 D4', 50.2, 3, .06, 760); seq(pluck, 'C5 A4 F5 E5 - C5 A4 G4 - F4 - D4', 47.2, .5, .30, send=.6); sub('F2', 47, 2.2, .12); sub('E2', 49.4, .9, .12); sub('D2', 50.4, .9, .12); sub('C2', 51.4, .9, .12); sub('Bb1', 52.4, 1.3, .13); rumble(49.4, 4.8, .85, True)
# P9–P10 貪睡：秒針；鬧鐘一響、按掉，和弦就被往上推一格
for i in range(13): tick(54 + i, .75 if i < 10 else .55, i % 2 == 0)
for i, (h, ch) in enumerate(zip((55.4, 56.9, 58.4, 59.9, 61.3), ('D3 A3 E4', 'Eb3 Bb3 F4', 'F3 C4 G4', 'G3 D4 A4', 'Ab3 Eb4 Bb4'))):
    drum(h, .34 + .05 * i, 52); pad(ch, h, 1.35 if i < 4 else 2.2, .045 + .006 * i, 900 + 150 * i, .08, .5); piano(ch.split()[2], h, .34)
pad('D2 A2', 54, 1.6, .06, 380, .6, .6); air(62, 1.95, 1.1); strings('A3 Bb3', 62.1, 1.7, .035, 1500, 1.1, .05, 1.2); drum(64, .85, 40); piano('D2', 64, .6, 6); sub('D1', 64, 2.4, .10, .02, 1.5)
# P11 四個空位：一格一個音，往下走
for t, n, ch in ((67.15, 'A4', 'D3 A3'), (68.75, 'G4', 'Bb2 F3'), (70.35, 'F4', 'G2 D3'), (71.95, 'D4', 'A2 E3')): piano(n, t, .46, 6); piano(ch.split()[0], t, .36, 6); pad(ch, t, 1.5, .05, 520, .3, 1.4)
piano('E4', 73.6, .34, 6); piano('C#4', 74.6, .30, 6); pad('A2 E3 G3', 73.5, 2.4, .05, 480); sub('A1', 72, 3.6, .11)
# P12 石頭越長越大：四次重擊，弦樂擠在一起，然後全部抽掉
for i, t in enumerate((76.6, 78, 79.4, 80.8)): drum(t, .55 + .13 * i, 44 - i * 2); sub(('D2', 'C#2', 'C2', 'Bb1')[i], t, 1.2, .13 + .02 * i, .02, .3); rumble(t, 1.5, .8 + .25 * i)
strings('D3 A3', 76.6, 6.6, .035, 1200, 1.5, .25, .8); strings('Eb4 A4', 78, 5.2, .032, 1500, 1.5, .25, 1); strings('C#5 G5', 79.6, 3.6, .026, 1900, 1.2, .25, 1.2); rumble(81.2, 2.2, 1.7, True); air(80, 3.3, 1.2, 300, 1800)
# P13 站在山頂等：只剩一條線和秒針
pad('D4 A4', 84.3, 7, .022, 700, 2.4, 2); sub('D2', 85, 6, .06, 2); tick(85, .30); tick(87, .30, False); tick(89, .30); tick(91, .30, False); bell('A5', 86.2, .28, pan=-.3); bell('E5', 90, .25, pan=.3)
# P14 白天停下來問半夜：動機走到一半停住；問完整張圖轉 180 度，倒放的和弦吸進第 101 秒
seq(piano, 'D4 E4 F4', 92, 1, .42); pad('D3 A3 C4', 92, 2.8, .05, 700, .5); drum(92, .35, 48); drum(93, .30, 48); piano('A4', 94.9, .36, 6); pad('Bb2 F3 D4', 95, 3.4, .045, 620, 1.0); sub('Bb1', 95, 3.2, .09, .8); reverse('D3 A3 D4 F4 A4', 101, 2.6, .85); air(98.9, 2.05, 1.)
# P15 半夜在上面回答：同樣的音往下走。說完兩人再推，兩條旋律反向同時走，加上心跳
drum(101, .7); seq(piano, 'A4 F4 E4 D4', 101, 1, .54); pad('Bb2 F3 D4', 101, 2, .065, 1000, .1); pad('G2 D3 Bb3', 103, 2, .065, 900, .5); strings('F4 A4 D5', 101, 1.8, .040, 1800, .25); strings('D4 G4 Bb4', 103, 1.7, .036, 1700); sub('Bb1', 101, 1.8, .15, .03); sub('G1', 103, 1.8, .15)
seq(piano, 'D4 E4 F4 A4', 105, 1, .46, pan=-.35); seq(piano, 'A5 F5 E5 D5', 105, 1, .36, pan=.35); pad('D3 G3 A3 E4', 105, 3.4, .06, 950, .6, 1.2); sub('D2', 105, 3.6, .13); strings('D4 E4 A4', 105.6, 3, .036, 1600, 1.2, .5, .5)
for i in range(3): drum(106 + i, .40 + i * .06, 48); drum(106.28 + i, .22, 44)
# P16 格子：秒針；五格依序點亮，五個音往上
for i in range(8): tick(109 + i, .42, i % 2 == 0)
pad('G2 D3 F3', 109, 2.4, .05, 480, .4); [bell(n, 111.5 + k * .13, .5, pan=-.6 + k * .3) for k, n in enumerate('D5 F5 G5 A5 D6'.split())]; pad('Bb2 F3 A3 D4', 111.5, 2.4, .06, 1100, .3); pad('C3 G3 D4 E4', 113.8, 2.2, .06, 1000, .5, 1.0); seq(pluck, 'D5 A4 F5 A4 D5 A4 G5 A4 E5 G4 C5 G4 D5 G4 E5 G4', 112, .25, .20, send=.6); sub('Bb1', 111.5, 2.1, .13); sub('C2', 113.8, 2, .13)
# P17 只剩一格亮著：一個人的音樂盒
seq(bell, 'A5 F5 E5 D5', 117.6, 1, .42, pan=.15); pad('D3 A3', 117, 2.2, .035, 420, .8); pad('G3 Bb3 D4 F4', 119, 3, .055, 850, .5); pad('A3 C4 E4 G4', 122, 2.6, .05, 800, .8); seq(bell, 'D5 F5 A5 - G5 - E5', 120.6, .75, .34, pan=-.1); sub('G1', 119, 2.8, .11); sub('A1', 122, 2.6, .11)
# P18 認出自己：第一次走到大調
for t, d, ch, st, bs in ((125, 2, 'Bb2 F3 D4', 'D4 F4 Bb4', 'Bb1'), (127, 2, 'F3 A3 C4', 'C4 F4 A4', 'A1'), (129, 2, 'G2 D3 Bb3', 'D4 G4 Bb4', 'G1'), (131, 3.2, 'D3 A3 F#4', 'D4 F#4 A4', 'D2')): pad(ch, t, d, .06, 950, .6); strings(st, t, d, .034, 1500, .9); sub(bs, t, d, .13)
seq(piano, 'F4 D4 C4 F4 G4 Bb4 A4', 125, 1, .42); piano('F#4', 131, .5, 6); piano('A4', 132, .42, 6); piano('D5', 133, .40, 6)
# P19–P20 分時間：白天彈一句，半夜接一句
for t, d, ch, bs in ((134, 2, 'G3 B3 D4', 'G1'), (136, 2.4, 'D3 F#3 A3', 'D2'), (138.4, 2.6, 'E3 G3 B3 D4', 'E2'), (141, 2, 'G3 B3 D4 F#4', 'G1'), (143, 2, 'A3 C#4 E4', 'A1'), (145, 2, 'B2 F#3 D4', 'B1'), (147, 2, 'G2 D3 B3', 'G1')): pad(ch, t, d, .055, 900, .6); sub(bs, t, d, .12)
seq(piano, 'D4 E4 F#4 A4', 134, .75, .42, pan=-.25); seq(bell, 'A5 F#5 E5 D5', 138, .75, .42, pan=.3); seq(piano, 'D4 E4 F#4 A4', 141, .75, .42, pan=-.25); seq(bell, 'A5 F#5 E5 D5', 144.6, .75, .42, pan=.3); strings('D4 G4 B4', 145, 3.6, .024, 1400, 1.6)
# P21 石頭又滾下去：同樣的隆隆聲，這次和弦是亮的；他慢慢走下山
rumble(149.7, 4.2, .8, False); pad('D3 A3 E4', 149, 3.4, .055, 900, .6); pad('G2 D3 B3', 152.4, 3, .055, 850); pad('E3 G3 B3 D4', 155.4, 2.6, .050, 850, .8); sub('D2', 149, 3, .12); sub('G1', 152.4, 2.8, .12); sub('E2', 155.4, 2.4, .10); seq(pluck, 'A5 D6 F#5 E6 A5 B5 D6', 151.4, .32, .26, send=.8)
for n, t, v in (('A4', 150, .36), ('F#4', 151, .34), ('E4', 153, .34), ('D4', 154.4, .34), ('B3', 155.6, .32), ('A3', 156.8, .32)): piano(n, t, v)
# P22 慢慢走過去，停一下，再推一次：兩秒一個和弦，一直推到片尾
for i in range(5): pluck(('D3', 'A3', 'D3', 'B3', 'A3')[i], 158 + i, .40, (-1) ** i * .2, 1.6); tick(158 + i, .22, i % 2 == 0)
pad('D3 A3', 158, 4.8, .04, 600, 1.2); pad('E3 A3 D4', 163, 2, .045, 700, .8, .8); air(163.4, 1.55, .7); reverse('A3 D4 E4', 165, 1.6, .5)
for k, (t, ch, st, bs) in enumerate(((165, 'D3 A3 F#4', 'D4 F#4 A4', 'D2'), (167, 'B2 F#3 D4', 'D4 F#4 B4', 'B1'), (169, 'G2 D3 B3', 'D4 G4 B4', 'G1'), (171, 'A2 E3 C#4', 'E4 A4 C#5', 'A1'))):
    g = .78 + .08 * k; pad(ch, t, 2, .065 * g, 950 + 80 * k, .3); strings(st, t, 2, .046 * g, 1600 + 150 * k, .6); sub(bs, t, 2, .16 * g, .05, .4); drum(t, .44 + .05 * k); drum(t + 1, .22 + .04 * k, 44)
seq(piano, 'D4 E4 F#4 A4 B4 A4 D5 C#5', 165, 1, .56); seq(piano, 'A5 F#5 E5 E5', 169, 1, .34, pan=.35)
# 片尾：不說是白天還是半夜的空心和弦
pad('D2 A2 D3 A3 E4', 173, 3, .085, 800, .25, 2.8); sub('D2', 173, 3, .14, .1, 2.6); drum(173, .55); piano('D3', 173, .5, 6); piano('D5', 173, .5, 6); piano('A5', 174.5, .30, 5); piano('D6', 176, .22, 4)

# ---------- 殘響與總輸出 ----------
n = int(4.2 * SR); t = T(4.2); ir = rng.standard_normal((n, 2)) * (np.exp(-t * 1.75) * (1 - np.exp(-t * 60)))[:, None]; F = np.fft.rfftfreq(n, 1 / SR)[:, None]; ir = np.fft.irfft(np.fft.rfft(ir, axis=0) / (1 + (F / 3200) ** 2) / (1 + (160 / np.maximum(F, 1)) ** 4), n, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
M = 1 << 24; rv = np.stack([np.fft.irfft(np.fft.rfft(wet[:, c], M) * np.fft.rfft(ir[:, c], M), M)[:N] for c in (0, 1)], 1); mix = dry + rv * .85
X = np.fft.rfft(mix, M, axis=0); f = np.fft.rfftfreq(M, 1 / SR)[:, None]; eq = 1 / (1 + (30 / np.maximum(f, .1)) ** 6) * (1 - .34 / (1 + (f / 115) ** 4)) * (1 + 1.1 / (1 + (1100 / np.maximum(f, .1)) ** 2)); mix = np.fft.irfft(X * eq, M, axis=0)[:N] # 低音收一點、高音提一點，小喇叭才聽得到
mix = mix[:SR * END]; mix[-int(1.2 * SR):] *= (np.linspace(1, 0, int(1.2 * SR)) ** 1.5)[:, None]; mix[:int(.05 * SR)] *= np.linspace(0, 1, int(.05 * SR))[:, None]
mix = np.tanh(mix / np.percentile(abs(mix), 99.97) * .95) * .82
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok', sys.argv[1], round(len(mix) / SR, 2), '秒')
