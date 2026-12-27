#!/usr/bin/env python3
"""把 film.js 輸出成影片或圖片。
  python3 render.py 資料夾 video out.mp4
  python3 render.py 資料夾 patch 舊.mp4 新.mp4 起秒 迄秒 [起秒 迄秒 ...]   只重畫這幾段（照時間順序），其他沿用舊檔（總長變了的話，最後一段要畫到片尾）
  python3 render.py 資料夾 still 秒數 out.png [秒數 out.png ...]
    環境變數 SRC=book.js 換檔案、SCALE=1.5 放大輸出
  python3 render.py 資料夾 sheet out.jpg 欄數 秒數 [秒數 ...]   多格小圖總表
film.js 是 ES module，要 export：
  export const duration = 8;                 // 秒
  export async function draw(ctx, t) {...}   // ctx 是 1920x1080 的 2D canvas，t 是秒
每一格都從頭呼叫 draw，順序不保證，所以畫面只能由 t 決定（不要用 Math.random 或累積狀態）。
"""
import fcntl, time, http.server, json, os, shutil, subprocess, sys, tempfile, threading, urllib.parse, imageio_ffmpeg
FPS = 24
PAGE = """<!DOCTYPE html><meta charset="utf-8"><body><canvas id="c" width="1920" height="1080"></canvas><script type="module">
const q=new URLSearchParams(location.search),cv=document.getElementById('c'),ctx=cv.getContext('2d',{willReadFrequently:q.get('rf')==='1'}),post=(p,b)=>fetch(p,{method:'POST',body:b});
const reset=()=>{ctx.reset?ctx.reset():(cv.width=cv.width)};
addEventListener('error',e=>post('/done','error: '+e.message));
const K=+(q.get('k')||1);cv.width=1920*K;cv.height=1080*K;
try{const f=await import('/'+(q.get('src')||'film.js'));await document.fonts.ready;
if(q.get('info')){await post('/data',String(f.duration))}
else if(q.get('sheet')){const T=q.get('sheet').split(',').map(Number),n=+q.get('cols'),w=600,h=338,S=document.createElement('canvas');S.width=n*w;S.height=Math.ceil(T.length/n)*h;const x=S.getContext('2d');for(let i=0;i<T.length;i++){reset();await f.draw(ctx,T[i]);x.drawImage(cv,(i%n)*w,Math.floor(i/n)*h,w-4,h-4)}await post('/file/'+q.get('name'),await new Promise(r=>S.toBlob(r,'image/jpeg',.9)))}
else if(q.get('still')){for(const s of q.get('still').split(';')){const[t,n]=s.split(',');reset();ctx.scale(K,K);await f.draw(ctx,+t);await post('/file/'+n,await new Promise(r=>n.endsWith('.jpg')?cv.toBlob(r,'image/jpeg',.9):cv.toBlob(r,'image/png')))}}
else{const a=+q.get('a'),b=+q.get('b'),ch=[];let err;const e=new VideoEncoder({output:c=>{const u=new Uint8Array(c.byteLength);c.copyTo(u);ch.push(u)},error:x=>err=x});
e.configure({codec:'avc1.640028',width:1920,height:1080,bitrate:4.5e6,framerate:24,latencyMode:'quality',hardwareAcceleration:'prefer-software',avc:{format:'annexb'}});
for(let i=a;i<b;i++){reset();await f.draw(ctx,i/24);const v=new VideoFrame(cv,{timestamp:Math.round((i-a)*1e6/24)});e.encode(v,{keyFrame:(i-a)%48===0});v.close();while(e.encodeQueueSize>4)await new Promise(r=>setTimeout(r,2));if(err)throw err}
await e.flush();await post('/data',new Blob(ch))}
await post('/done','ok')}catch(x){await post('/done','error: '+(x.stack||x))}</script>"""

def run(folder, query, outdir=None, timeout=560):
    got, done = {}, threading.Event()
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=folder, **k)
        def log_message(s, *a): pass
        def do_GET(s):
            if s.path.startswith('/__page'):
                b = PAGE.encode(); s.send_response(200); s.send_header('Content-Type', 'text/html'); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
            else: super().do_GET()
        def do_POST(s):
            b = s.rfile.read(int(s.headers['Content-Length'])); p = urllib.parse.unquote(s.path)
            if p == '/data': got['data'] = b
            elif p == '/done':
                got.setdefault('done', b.decode()); done.set()
            else: open(os.path.join(outdir, os.path.basename(p)), 'wb').write(b)
            s.send_response(204); s.end_headers()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    prof = tempfile.mkdtemp(prefix='film-')
    p = subprocess.Popen(['google-chrome', '--headless=new', '--no-first-run', '--disable-extensions', '--user-data-dir=' + prof, f'http://127.0.0.1:{srv.server_port}/__page?{query}'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        if not done.wait(timeout): raise RuntimeError('逾時，畫面可能太慢')
        if got['done'] != 'ok': raise RuntimeError(got['done'])
        return got.get('data')
    finally:
        p.terminate()
        try: p.wait(10)
        except subprocess.TimeoutExpired: p.kill()
        srv.shutdown(); shutil.rmtree(prof, ignore_errors=True)

def slot(n=3):
    '''同時最多 n 個人在算圖，其他人排隊'''
    d = os.path.dirname(os.path.abspath(__file__))
    while True:
        for i in range(n):
            f = open(os.path.join(d, f'.slot{i}'), 'w')
            try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); return f
            except OSError: f.close()
        time.sleep(.3)

def main():
    hold = slot()
    folder, mode = os.path.abspath(sys.argv[1]), sys.argv[2]
    if mode == 'sheet':
        out = os.path.abspath(sys.argv[3]); run(folder, f'sheet={",".join(sys.argv[5:])}&cols={sys.argv[4]}&name=' + urllib.parse.quote(os.path.basename(out)), os.path.dirname(out)); print('ok', out); return
    if mode == 'still':
        a = sys.argv[3:]; out = os.path.dirname(os.path.abspath(a[1])); names = [f'{t},{os.path.basename(n)}' for t, n in zip(a[::2], a[1::2])]
        run(folder, 'still=' + urllib.parse.quote(';'.join(names), safe=',;') + f"&src={os.environ.get('SRC', 'film.js')}&k={os.environ.get('SCALE', '1')}", out); print('ok', *a[1::2]); return
    n = round(float(run(folder, 'info=1')) * FPS); ff = imageio_ffmpeg.get_ffmpeg_exe()
    if mode == 'patch': # 每 48 格一個關鍵格，所以從關鍵格切開再接回去
        old, new = sys.argv[3:5]; v = [float(x) for x in sys.argv[5:]]; R = [(int(a * FPS) // 48 * 48, min(n, -(-round(b * FPS) // 48) * 48)) for a, b in zip(v[::2], v[1::2])]; errs = []
        if any(p[1] > q[0] for p, q in zip(R, R[1:])): raise SystemExit('時段重疊，請合併成一段')
        jobs = [(i, x, min(x + 96, b)) for i, (a, b) in enumerate(R) for x in range(a, b, 96)]; mid = [None] * len(jobs); gate = threading.Semaphore(6)
        def one(k):
            with gate:
                try: mid[k] = run(folder, f'a={jobs[k][1]}&b={jobs[k][2]}')
                except Exception as e: errs.append(str(e))
        th = [threading.Thread(target=one, args=(k,)) for k in range(len(jobs))]; [t.start() for t in th]; [t.join() for t in th]
        if errs: raise SystemExit(errs[0])
        raw = subprocess.run([ff, '-v', 'error', '-i', old, '-c', 'copy', '-bsf:v', 'h264_mp4toannexb,h264_metadata=aud=insert', '-f', 'h264', '-'], capture_output=True, check=True).stdout
        aud = b'\0\0\0\1\x09'; at = [0]
        while (p := raw.find(aud, at[-1] + 5)) > 0: at.append(p)
        if len(at) != n and (R[-1][1] != n or R[-1][0] > len(at)): raise SystemExit(f'舊檔 {len(at)} 格，現在的 film.js 是 {n} 格，長度不同時最後一段要重畫到片尾')
        at.append(len(raw)); parts, e = [], 0
        for i, (a, b) in enumerate(R): parts += [raw[at[e]:at[a]], *[m for j, m in zip(jobs, mid) if j[0] == i]]; e = b
        if e < n: parts.append(raw[at[e]:])
        subprocess.run([ff, '-v', 'error', '-y', '-f', 'h264', '-framerate', str(FPS), '-i', '-', '-c', 'copy', '-bsf:v', 'setts=pts=N/24/TB:dts=N/24/TB:duration=1/24/TB', '-movflags', '+faststart', new], input=b''.join(parts), check=True); print(new, n, 'frames, 重畫', R); return
    k = min(7, max(1, n // 240)); cut = [round(n * i / k / 48) * 48 for i in range(k)] + [n]; parts, errs = [None] * k, []
    def job(i):
        try: parts[i] = run(folder, f'a={cut[i]}&b={cut[i+1]}')
        except Exception as e: errs.append(str(e))
    th = [threading.Thread(target=job, args=(i,)) for i in range(k)]; [t.start() for t in th]; [t.join() for t in th]
    if errs: raise SystemExit(errs[0])
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-y', '-f', 'h264', '-framerate', str(FPS), '-i', '-', '-c', 'copy', '-bsf:v', 'setts=pts=N/24/TB:dts=N/24/TB:duration=1/24/TB', '-movflags', '+faststart', sys.argv[3]], input=b''.join(parts), check=True)
    print(sys.argv[3], n, 'frames', round(os.path.getsize(sys.argv[3]) / 1e6, 1), 'MB')
main()
