# 日夜的我們

「傾聽與對話：冰山理論奇幻之旅」期末專題，第 37 組 薛西弗斯的作息。

一個一直想早睡早起的大學生，每天把石頭往山上推，到了夜裡石頭又滾下來。他站在山頂等，才發現把石頭推回來的是夜裡的自己。

- [動畫](成品/第37組_薛西弗斯的作息_敘事動畫.mp4)：2 分 59 秒
- [繪本](成品/第37組_薛西弗斯的作息_故事繪本.pdf)：24 頁

## 檔案

- `動畫/剪影/`：動畫的分鏡和繪圖程式
- `動畫/音樂/`：配樂和音效
- `繪本/`：繪本的文字和排版
- `動畫/模板/`、`動畫/輸出/`：試過的其他畫風和劇本

## 重新產生

需要 Python 3、Google Chrome、Noto Serif CJK 字型，以及 `pip install imageio-ffmpeg pillow numpy`。

```bash
cd 動畫/剪影
python3 render.py . video 無聲.mp4
python3 ../音樂/score.py 配樂.wav
python3 ../音樂/sfx.py 音效.wav
../音樂/mix.sh 無聲.mp4 配樂.wav 音效.wav 動畫.mp4

cd ../../繪本
python3 book.py --draw
```

## 參考與工具

卡繆《薛西弗斯的神話》。圖像、動畫和配樂的程式以 Claude 撰寫，字型是 Noto Serif CJK。
