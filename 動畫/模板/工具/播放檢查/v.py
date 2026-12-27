import http.server,threading,subprocess,tempfile,shutil,os,sys
V=os.path.dirname(os.path.abspath(__file__)); mp4=sys.argv[1]; ev=threading.Event(); res=[]
class S(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_GET(s):
        f={'/v.html':(V+'/v.html','text/html'),'/video.mp4':(mp4,'video/mp4')}.get(s.path)
        if not f: s.send_response(404); s.end_headers(); return
        d=open(f[0],'rb').read(); n=len(d); r=s.headers.get('Range')
        if r:
            a,b=r.split('=')[1].split('-'); a=int(a); b=min(int(b) if b else n-1,n-1); d=d[a:b+1]; s.send_response(206); s.send_header('Content-Range',f'bytes {a}-{b}/{n}')
        else: s.send_response(200)
        s.send_header('Accept-Ranges','bytes'); s.send_header('Content-Type',f[1]); s.send_header('Content-Length',str(len(d))); s.end_headers()
        try: s.wfile.write(d)
        except ConnectionError: pass
    def do_POST(s):
        b=s.rfile.read(int(s.headers['Content-Length'])); s.send_response(204); s.end_headers()
        if s.path=='/shot': open(V+'/shot.jpg','wb').write(b)
        else: res.append(b.decode()); ev.set()
h=http.server.ThreadingHTTPServer(('127.0.0.1',0),S); threading.Thread(target=h.serve_forever,daemon=True).start()
p=tempfile.mkdtemp(); c=subprocess.Popen(['google-chrome','--headless=new','--no-first-run','--autoplay-policy=no-user-gesture-required','--user-data-dir='+p,f'http://127.0.0.1:{h.server_port}/v.html'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
print(res if ev.wait(50) else 'timeout'); c.terminate(); c.wait(10); shutil.rmtree(p,ignore_errors=True)
