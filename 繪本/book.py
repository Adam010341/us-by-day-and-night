#!/usr/bin/env python3
"""把繪本排成 PDF：python3 book.py [--draw]   加 --draw 會重新畫圖（約 20 秒），只改字就不用加。
畫面在 ../動畫/剪影/book.js，文字在下面的 TEXT。座標是 1920x1080 的畫面座標。
"""
import html, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); IMG = os.path.join(HERE, '圖'); FILM = os.path.join(HERE, '..', '動畫', '剪影'); OUT = os.path.join(HERE, '第37組_薛西弗斯的作息_故事繪本.pdf')
D, N = '#33202f', '#ede2cf' # 日的字、夜的字
# 頁碼: [(x, y, 對齊, 顏色, 文字), ...]；「」開頭的行是對白，字大一點
TEXT = {
 2: [(960, 250, 'c', D, '給每個說過\n「從今天開始」的人')],
 3: [(130, 130, 'l', D, '「從今天開始！」\n早上，我把石頭往山上推。')],
 4: [(1830, 190, 'r', N, '到了晚上，\n手機的光比月亮還近。\n石頭在我背後，悄悄滾了下去。')],
 5: [(130, 890, 'l', N, '早八的課，老師說了很多話。\n每一句都從我頭上飛過去。')],
 6: [(1790, 150, 'r', D, '我坐得很直。\n影子先睡著了。')],
 7: [(470, 170, 'l', N, '凌晨兩點，\n我看別人跑步、舉重、念書。\n看著看著，影子變得好高。')],
 8: [(130, 130, 'l', D, '第一天七點起床。\n第二天也是，第三天也是。\n石頭一天比一天高。')],
 9: [(130, 130, 'l', N, '考完試那天晚上，大家說再玩一場。\n每張臉都亮亮的，\n沒有人回頭看山。')],
 10: [(110, 40, 'l', D, '「再五分鐘……」\n每按掉一個鬧鐘，太陽就跳一格。')],
 11: [(960, 912, 'c', D, '「兩點……下午兩點？」\n床的影子早就走到那裡了。')],
 12: [(960, 960, 'c', N, '考卷發了，報告開始了，菜上桌了，車騎遠了。每個地方都留著我的位子。')],
 13: [(1040, 450, 'l', N, '石頭越來越大，\n最後只剩下我站的這一小塊。')],
 14: [(120, 120, 'l', N, '這天晚上我不推了。\n我站在山頂等，想看看\n是誰把石頭推下來的。')],
 15: [(130, 130, 'l', D, '他就在我腳下。\n「你為什麼每天晚上都把它推回來？」')],
 16: [(130, 70, 'l', N, '「我也在往上推啊。」\n從他那邊看，倒過來的人是我。')],
 17: [(960, 912, 'c', N, '日的我說：「我怕我不夠好。」\n上課、吃飯、報告、運動、念書，每一格都要亮著。')],
 18: [(960, 908, 'c', N, '夜的我說：「但只有這裡屬於我。」\n十二點到三點，沒有人會來找我。')],
 19: [(110, 470, 'l', D, '「我以為你在害我。」'), (1810, 470, 'r', N, '「我只是想要一點\n自己的時間。」')],
 20: [(110, 520, 'l', D, '「傍晚這段給你。」\n我把還亮著的那一點光\n遞過去。')],
 21: [(1810, 420, 'r', N, '「那十二點以後給你。」\n石頭停在半路，\n我們靠著它坐了一會兒。')],
 22: [(130, 130, 'l', D, '隔天，石頭還是滾下去了。\n我看著它滾到底，\n才慢慢走下山。')],
 23: [(130, 130, 'l', D, '走到石頭旁邊，停一下。\n然後，我們再推一次。')],
 24: [(800, 330, 'l', N, '日夜的我們'), (800, 440, 's', N, '第 37 組　薛西弗斯的作息\n范啟彥　王荻羲　李佳穎\n林琮翔　張祐銓　潘振中\n\n圖：以 Claude 撰寫程式繪製\n參考：卡繆《薛西弗斯的神話》')]}

def main():
    os.makedirs(IMG, exist_ok=True)
    if '--draw' in sys.argv:
        ps = [subprocess.Popen([sys.executable, 'render.py', '.', 'still', *[a for n in range(k, 25, 3) for a in (str(n), os.path.join(IMG, f'{n:02d}.jpg'))]], cwd=FILM, env={**os.environ, 'SRC': 'book.js', 'SCALE': '1.5'}) for k in (1, 2, 3)]
        if any(p.wait() for p in ps): raise SystemExit('畫圖失敗')
    pages = []
    for n in range(1, 25):
        t = ''
        for x, y, a, col, s in TEXT.get(n, []):
            pos = f'left:{x}px;text-align:left' if a in 'ls' else f'right:{1920 - x}px;text-align:right' if a == 'r' else f'left:{x - 900}px;width:1800px;text-align:center'
            t += f'<div class="t {"small" if a == "s" else ""}" style="top:{y}px;{pos};color:{col}">' + ''.join(f'<p class="{"say" if (l.startswith("「") and l.endswith("」")) or (s.startswith("「") and s.endswith("」")) else ""}">{html.escape(l) or "&nbsp;"}</p>' for l in s.split('\n')) + '</div>'
        pages.append(f'<section><img src="file://{IMG}/{n:02d}.jpg">{t}</section>')
    doc = '<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>日夜的我們</title><style>@page{size:1920px 1080px;margin:0}*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Noto Serif CJK TC",serif;font-weight:700}section{position:relative;width:1920px;height:1080px;overflow:hidden;break-after:page}section:last-child{break-after:auto}img{position:absolute;width:1920px;height:1080px}.t{position:absolute;font-size:46px;line-height:1.68;letter-spacing:.04em;white-space:nowrap}.say{font-size:56px;line-height:1.6;margin-left:-.42em}.small{font-size:30px;line-height:1.7}</style>' + ''.join(pages)
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'b.html'); open(p, 'w').write(doc)
        subprocess.run(['google-chrome', '--headless=new', '--no-first-run', '--user-data-dir=' + os.path.join(d, 'c'), '--allow-file-access-from-files', '--no-pdf-header-footer', '--print-to-pdf=' + OUT, 'file://' + p], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
    print('ok', OUT, round(os.path.getsize(OUT) / 1e6, 1), 'MB')
if __name__ == '__main__': main()
