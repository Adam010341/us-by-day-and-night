#!/bin/bash
# 把配樂和音效接進影片：mix.sh 無聲影片.mp4 配樂.wav 音效.wav 輸出.mp4 [配樂dB -3] [音效dB +3]
FF=$(python3 -c 'import imageio_ffmpeg as i;print(i.get_ffmpeg_exe())')
"$FF" -v error -y -i "$1" -i "$2" -i "$3" -filter_complex "[1:a]volume=${5:--3}dB[a];[2:a]volume=${6:-3}dB[b];[a][b]amix=2:normalize=0,alimiter=limit=0.86:level=0:attack=3:release=80[o]" -map 0:v -map '[o]' -c:v copy -c:a aac -b:a 192k -movflags +faststart "$4"
