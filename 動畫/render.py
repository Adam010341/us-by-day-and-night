#!/usr/bin/env python3
"""用本機的 Chrome 把動畫輸出成 MP4 或圖片，不需要 ffmpeg。

  python3 render.py video 輸出檔.mp4 [story|sample] [位元率]
  python3 render.py still 資料夾 秒,倍率,字幕(0/1),檔名 [...]
"""
import http.server, json, os, shutil, struct, subprocess, sys, tempfile, threading, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
FPS, W, H = 24, 1920, 1080
LENGTH = {'story': 176, 'sample': 35}


class Job:
    def __init__(self, outdir=None):
        self.parts, self.outdir, self.result, self.done = {}, outdir, None, threading.Event()


def serve(job):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=HERE, **k)

        def log_message(self, *a):
            pass

        def do_POST(self):
            body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
            p = urllib.parse.unquote(self.path).strip('/').split('/')
            if p[0] == 'file' and job.outdir:
                with open(os.path.join(job.outdir, os.path.basename(p[1])), 'wb') as f:
                    f.write(body)
            elif p[0] == 'part':
                job.parts[p[2]] = body
            elif p[0] == 'done':
                job.result = body.decode()
                job.done.set()
            self.send_response(204)
            self.end_headers()

    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def chrome(query, job, timeout=280):
    server = serve(job)
    prof = tempfile.mkdtemp(prefix='anim-')
    p = subprocess.Popen(['google-chrome', '--headless=new', '--no-first-run', '--disable-extensions', '--hide-scrollbars',
                          '--disable-background-timer-throttling', f'--user-data-dir={prof}', '--remote-debugging-port=0',
                          f'http://127.0.0.1:{server.server_port}/index.html?{query}'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        if not job.done.wait(timeout):
            raise SystemExit('Chrome 沒有在時限內完成')
        if job.result != 'ok':
            raise SystemExit(job.result)
    finally:
        p.terminate()
        try:
            p.wait(10)
        except subprocess.TimeoutExpired:
            p.kill()
        server.shutdown()
        shutil.rmtree(prof, ignore_errors=True)


def box(kind, *data):
    d = b''.join(data)
    return struct.pack('>I', 8 + len(d)) + kind + d


def full(kind, flags, *data):
    return box(kind, struct.pack('>I', flags), *data)


def mp4(path, desc, samples, blobs):
    n, tick = len(samples), 512
    scale, dur = FPS * tick, n * tick
    mat = struct.pack('>9I', 0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)
    avc1 = box(b'avc1', bytes(6), struct.pack('>H', 1), bytes(16), struct.pack('>HHIIIH', W, H, 0x480000, 0x480000, 0, 1),
               bytes(32), struct.pack('>Hh', 24, -1), box(b'avcC', desc),
               box(b'colr', b'nclx', struct.pack('>HHHB', 1, 1, 1, 0)))
    keys = [i + 1 for i, s in enumerate(samples) if s[1]]
    ftyp = box(b'ftyp', b'isom', struct.pack('>I', 512), b'isomiso2avc1mp41')

    def moov(offset):
        stbl = box(b'stbl', full(b'stsd', 0, struct.pack('>I', 1), avc1), full(b'stts', 0, struct.pack('>III', 1, n, tick)),
                   full(b'stss', 0, struct.pack('>I', len(keys)), struct.pack(f'>{len(keys)}I', *keys)),
                   full(b'stsc', 0, struct.pack('>IIII', 1, 1, n, 1)),
                   full(b'stsz', 0, struct.pack('>II', 0, n), struct.pack(f'>{n}I', *[s[0] for s in samples])),
                   full(b'stco', 0, struct.pack('>II', 1, offset)))
        minf = box(b'minf', full(b'vmhd', 1, bytes(8)), box(b'dinf', full(b'dref', 0, struct.pack('>I', 1), full(b'url ', 1))), stbl)
        mdia = box(b'mdia', full(b'mdhd', 0, struct.pack('>IIIIHH', 0, 0, scale, dur, 0x55c4, 0)),
                   full(b'hdlr', 0, bytes(4), b'vide', bytes(12), b'VideoHandler\0'), minf)
        tkhd = full(b'tkhd', 3, struct.pack('>IIIII', 0, 0, 1, 0, dur), bytes(8), struct.pack('>hhhH', 0, 0, 0, 0), mat, struct.pack('>II', W << 16, H << 16))
        mvhd = full(b'mvhd', 0, struct.pack('>IIIIIH', 0, 0, scale, dur, 0x10000, 0x100), bytes(10), mat, bytes(24), struct.pack('>I', 2))
        return box(b'moov', mvhd, box(b'trak', tkhd, mdia))

    size = sum(map(len, blobs))
    offset = len(ftyp) + len(moov(0)) + 8
    with open(path, 'wb') as f:
        f.write(ftyp + moov(offset) + struct.pack('>I', 8 + size) + b'mdat')
        for b in blobs:
            f.write(b)


def video(path, which='story', rate=5e6, workers=7):
    TOTAL = LENGTH[which] * FPS
    cut = [round(TOTAL * i / workers / (2 * FPS)) * 2 * FPS for i in range(workers)] + [TOTAL]
    jobs, threads, errors = [], [], []

    def run(i):
        try:
            chrome(f'part={i}&from={cut[i]}&to={cut[i + 1]}&set={which}&rate={int(rate)}', jobs[i])
        except SystemExit as e:
            errors.append(f'第 {i} 段：{e}')

    for i in range(workers):
        jobs.append(Job())
        threads.append(threading.Thread(target=run, args=(i,)))
        threads[-1].start()
    for t in threads:
        t.join()
    if errors:
        raise SystemExit('\n'.join(errors))
    metas = [json.loads(j.parts['meta']) for j in jobs]
    if any(m['desc'] != metas[0]['desc'] for m in metas):
        raise SystemExit('各段的編碼設定不同，不能直接接起來')
    samples = [s for m in metas for s in m['samples']]
    if len(samples) != TOTAL:
        raise SystemExit(f'影格數不對：{len(samples)}，應為 {TOTAL}')
    mp4(path, bytes(metas[0]['desc']), samples, [j.parts['data'] for j in jobs])
    print(path, f'{len(samples)} 格', f'{len(samples) / FPS:.1f} 秒', f'{os.path.getsize(path) / 1e6:.1f} MB')


if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == 'video':
        video(sys.argv[2], *sys.argv[3:4], *map(float, sys.argv[4:5]))
    elif len(sys.argv) >= 4 and sys.argv[1] == 'still':
        os.makedirs(sys.argv[2], exist_ok=True)
        chrome('still=' + urllib.parse.quote(';'.join(sys.argv[3:]), safe=',;'), Job(sys.argv[2]))
        print('\n'.join(sorted(os.listdir(sys.argv[2]))))
    else:
        raise SystemExit(__doc__)
