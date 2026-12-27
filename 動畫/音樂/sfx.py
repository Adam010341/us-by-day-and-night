#!/usr/bin/env python3
"""《日夜的我們》音效：全部用程式合成，和配樂分開一軌。  python3 sfx.py 輸出.wav
時間是影片的秒數，照 剪影/film.js 裡的動作時間排。
"""
import sys, wave, numpy as np
SR, LEN, END = 48000, 182, 179; N = SR * LEN; rng = np.random.default_rng(7); dry, wet = np.zeros((N, 2), np.float32), np.zeros((N, 2), np.float32)
def T(d): return np.arange(int(d * SR)) / SR
def put(x, t, g=1., pan=0., send=.25):
    i = int(t * SR); x = x[:max(0, N - i)]; a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; s = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.3 if x.ndim == 1 else x; dry[i:i + len(s)] += (s * g).astype(np.float32); wet[i:i + len(s)] += (s * g * send).astype(np.float32)
def band(d, lo, hi, o=4):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); x = np.fft.irfft(X / (1 + (lo / np.maximum(f, 1)) ** o) / (1 + (f / hi) ** o), n); return x / (x.std() + 1e-9)
def ease(n, a=.05, r=.1):
    w = np.ones(n); i, j = max(1, int(a * SR)), max(1, int(r * SR)); i, j = min(i, n), min(j, n); w[:i] *= np.linspace(0, 1, i); w[-j:] *= np.linspace(1, 0, j); return w

def rock(t, v=.6, size=1., pan=0): # 敲到石頭：幾個很短的共振加一聲悶響
    tt = T(.7); x = sum(a * np.sin(2 * np.pi * f / size * tt * (1 + rng.random() * .03) + rng.random() * 6) * np.exp(-tt * q) for f, a, q in ((780, 1, 46), (1310, .8, 60), (2120, .6, 85), (3380, .42, 120), (5100, .25, 170))) * .5
    x += band(.7, 900, 7000) * np.exp(-tt * 150) * .5 + np.sin(2 * np.pi * (72 / size) * tt + 3 * (1 - np.exp(-tt * 30))) * np.exp(-tt * 13 / size) * 1.1 * min(1.4, size); put(x * ease(len(x), .0004, .1), t, .26 * v, pan, .45)
    for _ in range(int(3 + 7 * v)): pebble(t + .06 + rng.random() ** 1.6 * .8, .16 * v * rng.random(), pan + rng.normal() * .25)
def pebble(t, v=.2, pan=0): tt = T(.07); f = 1900 + rng.random() * 3300; put((np.sin(2 * np.pi * f * tt) + .5 * np.sin(2 * np.pi * f * 1.71 * tt)) * np.exp(-tt * (90 + rng.random() * 80)), t, .22 * v, pan, .35)
def grind(t, d, v=.4, period=1.32, pan=0, pan2=None, rise=0): # 石頭磨著地面：一下一下使力
    tt = T(d); x = band(d, 110, 620) * .8 + band(d, 900, 2600) * .16; g = np.repeat(rng.random(int(d * 90) + 2) ** 3, int(SR / 90) + 1)[:len(tt)]; g = np.convolve(g, np.ones(260) / 260, 'same'); e = .25 + .75 * np.maximum(0, np.sin(2 * np.pi * tt / period)) ** 1.2; x = x * (.35 + 1.6 * g) * e * (1 + rise * tt / d) * ease(len(tt), .15, .3); p = np.linspace(pan, pan if pan2 is None else pan2, len(tt)); a = (p + 1) * np.pi / 4; put(np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.3, t, .055 * v, send=.2)
def roll(t, d, v=.6, bumps=6, pan=0, pan2=0, fade=True): # 滾下山：越滾越快，邊滾邊撞
    tt = T(d); u = tt / d; x = band(d, 45, 260) + band(d, 300, 1100) * .25; ph = 2 * np.pi * np.cumsum(1.5 + 7 * u) / SR; e = (.3 + .7 * u) * (.65 + .35 * np.sin(ph)) * ((1 - u ** 5) if fade else 1); p = np.linspace(pan, pan2, len(tt)); a = (p + 1) * np.pi / 4; x = x * e * ease(len(tt), .4, .5); put(np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.3, t, .085 * v, send=.35)
    for i in range(bumps): k = 1 - (1 - (i + .6) / bumps) ** 1.7; rock(t + d * k * .95, v * (.45 + .25 * rng.random()) * (1 - .6 * k if fade else 1), 1.35, pan + (pan2 - pan) * k)
def step(t, v=.4, pan=0): tt = T(.22); put((band(.22, 60, 260) * np.exp(-tt * 38) + band(.22, 1500, 5200) * np.exp(-tt * 55) * .35 * (rng.random(len(tt)) > .35)) * ease(len(tt), .002, .05), t, .10 * v, pan, .22)
def steps(t, n, dt, v=.4, pan=0, pan2=0): [step(t + i * dt, v * (.85 + .3 * rng.random()), pan + (pan2 - pan) * i / max(1, n - 1)) for i in range(n)]
def flap(t, v=.3, pan=0, pan2=None, n=3): [put(band(.13, 260, 1500) * np.sin(np.pi * T(.13) / .13) ** 2, t + i * .15, .05 * v * (1 - .2 * i), pan + ((pan2 if pan2 is not None else pan) - pan) * i / n, .6) for i in range(n)]
def page(t, v=.4, pan=0): tt = T(.42); put(band(.42, 1400, 6500) * (np.exp(-((tt - .12) / .05) ** 2) + .8 * np.exp(-((tt - .29) / .035) ** 2)), t, .05 * v, pan, .25)
def click(t, v=.4, pan=0, f=1500): tt = T(.06); put(band(.06, 800, 6000) * np.exp(-tt * 420) + np.sin(2 * np.pi * f * tt) * np.exp(-tt * 160) * .7, t, .12 * v, pan, .2)
def switch(t, v=.5, pan=0): click(t, v, pan, 900); click(t + .035, v * .6, pan, 1900)
def clink(t, v=.4, pan=0, f=3100): tt = T(.7); put(sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * q) for r, a, q in ((1, 1, 11), (2.32, .55, 17), (3.9, .3, 28))) * ease(len(tt), .0005, .1), t, .045 * v, pan, .4)
def scribble(t, d, v=.3, pan=0): tt = T(d); g = np.maximum(0, np.sin(2 * np.pi * 5.2 * tt + 2 * np.sin(tt * 3))) * (np.sin(tt * 2.6) > -.6); put(band(d, 1800, 5200) * np.convolve(g, np.ones(600) / 600, 'same') * ease(len(tt)), t, .022 * v, pan, .15)
def ring(t, d=.5, v=.5, pan=-.1): # 鬧鐘
    tt = T(d); x = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((1975, 1), (2637, .7), (3951, .3), (5270, .15))) * (.5 + .5 * np.sin(2 * np.pi * 15 * tt)) ** .5; put(x * ease(len(tt), .02, .03), t, .05 * v, pan, .35)
def wind(t, d, v=.3, lo=180, hi=620): tt = T(d); L, R = band(d, lo, hi), band(d, lo, hi); e = (.55 + .45 * np.sin(2 * np.pi * tt / 5.3 + 1)) * ease(len(tt), 1.2, 1.4); put(np.stack([L * e, R * np.roll(e, 9000)], 1), t, .022 * v, send=.3)
def rustle(t, v=.5): tt = T(.6); put(band(.6, 500, 3800) * (np.exp(-((tt - .1) / .06) ** 2) + .5 * np.exp(-((tt - .33) / .09) ** 2)), t, .055 * v, 0, .2)
def wheel(t, d, v=.3, pan=0, pan2=.6): # 腳踏車的棘輪聲
    for i in range(int(d * 15)): tt = T(.02); k = i / (d * 15); put(np.sin(2 * np.pi * 4200 * tt) * np.exp(-tt * 420) + band(.02, 2500, 8000) * np.exp(-tt * 500) * .5, t + i / 15 + rng.random() * .004, .028 * v * (1 - .5 * k), pan + (pan2 - pan) * k, .15)

# ---------- 照鏡頭排 ----------
grind(.2, 5.6, .55, 1.32, -.8, -.65); grind(.35, 5.5, .40, 1.32, .8, .65)                                   # P1 兩個人各推一邊
grind(6, 3.3, .6, 1.32, -.4, -.2); steps(6.3, 5, .66, .28, -.45, -.3); grind(9.3, 3.7, 1.25, 1.32, -.25, 0); steps(9.5, 6, .66, .6, -.35, -.15) # P2
[click(13.8 + i * .9, .10, -.35, 2400) for i in range(3)]; rock(15.5, .35, 1.3, .1); roll(15.6, 4.3, .85, 6, .1, .9)       # P3 滑手機、石頭滾走
page(20.5, .7, .6); page(24.6, .55, .6); [flap(20.4 + i * .42, .75 - i * .03, .6, -.7 + rng.random() * .4) for i in range(14)]          # P4 翻書、鳥
wind(27, 7, .35)                                                                                          # P5
for k in range(10): # P6 手機快剪：每 0.7 秒換一個畫面
    t = 34 + k * .7; page(t - .08, .30, .35); m = k % 6
    if m in (0, 3): steps(t + .1, 3, .22, .42, .35, .4)
    if m == 1: clink(t + .52, .7, .35, 1250); clink(t + .54, .5, .35, 1730); step(t + .08, .4, .35)
    if m in (2, 5): scribble(t + .1, .55, .9, .35)
    if m == 4: step(t + .32, .35, .35)
for t in (41, 43, 45): grind(t, 2, .85, 1.32, -.4, -.1); steps(t + .2, 3, .66, .42, -.4, -.2)                                    # P7
[click(47.4 + rng.random() * 4.5, .10 + rng.random() * .10, (rng.random() - .7) * .9, 2100 + rng.random() * 900) for _ in range(26)]; rock(49.4, .45, 1.3, .5); roll(49.5, 4.5, .9, 7, .5, .1, False) # P8
for h in (55.4, 56.9, 58.4, 59.9, 61.3): ring(h - .62, .60, .9); click(h, 1.0, -.1, 520); step(h + .02, .5, -.1)                                # P9 鬧鐘
rustle(64.0, 1.); rustle(65.4, .55)                                                                          # P10 坐起來
scribble(67.4, 1.3, 1.0, -.5); scribble(68.0, 1.1, .7, -.8); page(69.2, .55, .6); clink(70.9, .55, -.5); clink(71.35, .40, -.55, 3600); clink(72.6, .35, -.4, 2800); wheel(72.1, 3.8, .9, .3, .95); [clink(73.05 + x, .75, .5, 2150) for x in (0, .16)] # P11
for i, t in enumerate((76.6, 78, 79.4, 80.8)): rock(t, .8 + .2 * i, 1.4 + .3 * i, .15); roll(t + .05, 1.25, .5 + .15 * i, 0, .1, .1)                      # P12 石頭變大
wind(84.2, 7.8, .85); step(86.3, .35, .1); step(88.7, .35, -.05); step(90.1, .35, .1)                                          # P13
grind(92, 2.0, .85, 1.36, -.35, -.3); grind(92.2, 2.3, .7, 1.36, .35, .3); step(93.9, .5, -.35); step(94.3, .4, -.35); step(94.7, .35, .35)              # P14 兩邊推，先後停手
roll(98.9, 2.15, .75, 0, -.4, .4); rock(100.98, .8, 1.6); step(101.5, .35, -.3)                                              # 整張圖轉過去
rock(105.7, .5, 1.5); grind(105.8, 3.1, .85, 1.0, -.35, -.3); grind(106, 2.9, .75, 1.0, .35, .3); [pebble(105.8 + rng.random() * 2.9, .35, rng.normal() * .4) for _ in range(16)] # P15 再推，僵持
[switch(111.5 + k * .13, .55, (.6, -.8, -.3, .2, .6)[k]) for k in range(5)]; switch(116, .6); switch(119, .75, -.6)                       # P16–P17 開燈、關燈
grind(125, 4.1, .8, 1.36, -.4, -.35); grind(125.4, 3.7, .7, 1.36, .4, .35); [pebble(125.3 + rng.random() * 3.6, .3, rng.normal() * .4) for _ in range(14)]; rock(129.3, .40, 1.5); step(129.7, .35, -.3); step(130.0, .35, .3) # P18 兩邊往山頂推，說開了才鬆手
wind(134, 15, .30, 200, 520); rock(141.1, .30, 1.5)                                                              # P19–P20
rock(149.7, .4, 1.3, .2); roll(149.8, 3.6, .7, 6, .2, -.95); [flap(151.5 + i * .3, .6, .9, .1) for i in range(7)]; steps(152.1, 10, .60, .38, .4, 0)           # P21 走下山
steps(158.1, 8, .593, .62, .15, -.3); step(163.1, .4, -.3); rustle(164.4, .35); grind(165.2, 7.5, 1.15, 1.5, -.25, .05, .3); steps(165.4, 10, .75, .55, -.35, -.05)          # P22 再推一次

n = int(1.8 * SR); t = T(1.8); ir = rng.standard_normal((n, 2)) * (np.exp(-t * 4.2))[:, None]; F = np.fft.rfftfreq(n, 1 / SR)[:, None]; ir = np.fft.irfft(np.fft.rfft(ir, axis=0) / (1 + (F / 4200) ** 2) / (1 + (200 / np.maximum(F, 1)) ** 4), n, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); M = 1 << 24
mix = dry + .7 * np.stack([np.fft.irfft(np.fft.rfft(wet[:, c], M) * np.fft.rfft(ir[:, c], M), M)[:N] for c in (0, 1)], 1); mix = np.tanh(mix[:SR * END] * 2.2) * .8
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok', sys.argv[1], '峰值', round(float(abs(mix).max()), 2))
