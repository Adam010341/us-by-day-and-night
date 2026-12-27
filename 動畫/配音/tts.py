#!/usr/bin/env python3
"""把一句台詞變成 wav。語音工具裝在 ~/.cache/iceberg-tts（不在專案裡）。
  ~/.cache/iceberg-tts/venv/bin/python tts.py edge   out.wav "台詞" [語速 -10%] [音高 -8Hz] [聲音 zh-TW-YunJheNeural]   台詞會送到微軟
  ~/.cache/iceberg-tts/venv/bin/python tts.py kokoro out.wav "台词（要用簡體字）" [語速 1.0] [聲音編號 58–102 是男聲]     全在本機
"""
import asyncio, glob, os, subprocess, sys, wave
kind, out, text, *o = sys.argv[1:]
if kind == 'edge':
    import edge_tts
    rate, pitch, voice = (o + ['+0%', '+0Hz', 'zh-TW-YunJheNeural'][len(o):])[:3]
    asyncio.run(edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(out + '.mp3'))
    ff = os.environ.get('FFMPEG') or subprocess.check_output(['python3', '-c', 'import imageio_ffmpeg as i;print(i.get_ffmpeg_exe())'], text=True).strip()
    subprocess.run([ff, '-v', 'error', '-y', '-i', out + '.mp3', '-ac', '1', '-ar', '48000', out], check=True); os.remove(out + '.mp3')
else:
    import numpy as np, sherpa_onnx as so
    speed, sid = float((o + ['1.0'])[0]), int(o[1]) if len(o) > 1 else 58
    m = glob.glob(os.path.expanduser('~/.cache/iceberg-tts/model/kokoro-*'))[0]; onnx = (glob.glob(m + '/*int8*.onnx') + glob.glob(m + '/*.onnx'))[0]
    t = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=onnx, voices=m + '/voices.bin', tokens=m + '/tokens.txt', data_dir=m + '/espeak-ng-data', dict_dir=m + '/dict' if os.path.isdir(m + '/dict') else '', lexicon=m + '/lexicon-us-en.txt,' + m + '/lexicon-zh.txt'), num_threads=6), rule_fsts=','.join(sorted(glob.glob(m + '/*.fst')))))
    a = t.generate(text, sid=sid, speed=speed); s = np.clip(np.array(a.samples), -1, 1)
    with wave.open(out, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(a.sample_rate); w.writeframes((s * 32767).astype('<i2').tobytes())
with wave.open(out) as w: print(out, round(w.getnframes() / w.getframerate(), 2), '秒')
