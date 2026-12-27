#!/usr/bin/env python3
"""把 22 鏡各取一格拼成總表：python3 sheet22.py 輸出.jpg"""
import glob, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont
T = [3.6, 11.5, 16, 23, 32, 38.5, 44, 49.8, 58.4, 65.2, 74.6, 81, 88, 96.5, 103.2, 113.8, 122, 127.5, 137.5, 145, 153.2, 169.5]
f = ImageFont.truetype(glob.glob('/usr/share/fonts/**/NotoSerifCJK*Bold*', recursive=True)[0], 23, index=3)
with tempfile.TemporaryDirectory() as d:
    P = [os.path.join(d, f'{i + 1:02d}.png') for i in range(22)]
    ps = [subprocess.Popen([sys.executable, 'render.py', '.', 'still', *[a for i in range(k, 22, 2) for a in (str(T[i]), P[i])]], stdout=subprocess.DEVNULL) for k in (0, 1)]
    if any(p.wait() for p in ps): raise SystemExit('畫圖失敗')
    im = Image.new('RGB', (2290, 2188), '#f4eee2'); g = ImageDraw.Draw(im)
    for i, p in enumerate(P): x, y = 10 + i % 4 * 570, 10 + i // 4 * 363; im.paste(Image.open(p).convert('RGB').resize((560, 315), Image.LANCZOS), (x, y)); g.text((x + 4, y + 334), f'P{i + 1}', font=f, fill='#33202f', anchor='lm')
    im.save(sys.argv[1], quality=88)
