#!/usr/bin/env python3
"""Tiny local web server for the gallery. Unlike 'python3 -m http.server' it supports HTTP Range requests,
which browsers need to stream, loop and seek video without re-downloading the whole file (big clips stutter otherwise)."""
import http.server, os, re, socketserver, sys, mimetypes, json, subprocess, shutil
mimetypes.add_type('model/gltf-binary', '.glb'); mimetypes.add_type('image/webp', '.webp'); mimetypes.add_type('video/mp4', '.mp4')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000

LOCAL_ORIGIN = re.compile(r'^http://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$')

class H(http.server.SimpleHTTPRequestHandler):
    def _text(self, code, txt):
        b = txt.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_POST(self):
        # local-only editing endpoints, used by the ?edit layout editor (Edit_Gallery.command)
        path = self.path.split('?')[0]
        n = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(n) if n else b''
        if path == '/perf-report':   # the ?perf recorder posts its report here; it is saved next to index.html
            with open('gallery_perf_report.json', 'wb') as f: f.write(body)
            self._text(200, '')
            return
        if path not in ('/save-layout', '/save-lights', '/bake'):
            self._text(404, 'not found')
            return
        origin = self.headers.get('Origin', '')
        if origin and not LOCAL_ORIGIN.match(origin):   # never let another website drive the local editor
            self._text(403, 'origin not allowed')
            return
        if path == '/bake':
            venv = os.path.join('tools', '.venv', 'bin', 'python')
            py = venv if os.path.exists(venv) else sys.executable
            r = subprocess.run([py, 'tools/bake_lights.py'], capture_output=True, text=True)
            out = (r.stdout + r.stderr).strip()
            print('bake:', 'ok' if r.returncode == 0 else 'FAILED')
            self._text(200 if r.returncode == 0 else 500, out[-4000:])
            return
        target = 'layout.json' if path == '/save-layout' else os.path.join('tools', 'lights.json')
        try:
            json.loads(body.decode('utf-8'))
        except Exception as e:
            self._text(400, 'invalid json: %s' % e)
            return
        if os.path.exists(target):
            shutil.copyfile(target, target + '.previous')   # keep the last good version
        with open(target, 'wb') as f: f.write(body)
        self._text(200, 'saved ' + target)
    def send_head(self):
        rng = self.headers.get('Range')
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        m = re.match(r'bytes=(\d*)-(\d*)$', rng.strip())
        size = os.path.getsize(path)
        if not m or (not m.group(1) and not m.group(2)):
            return super().send_head()
        if m.group(1) == '':                       # suffix range: last N bytes
            start, end = max(0, size - int(m.group(2))), size - 1
        else:
            start = int(m.group(1)); end = int(m.group(2)) if m.group(2) else size - 1
        end = min(end, size - 1)
        if start >= size or start > end:
            self.send_error(416, 'Requested Range Not Satisfiable'); return None
        f = open(path, 'rb'); f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        self._left = end - start + 1
        return f
    def copyfile(self, src, dst):
        left = getattr(self, '_left', None)
        if left is None: return super().copyfile(src, dst)
        self._left = None
        while left > 0:
            buf = src.read(min(64 * 1024, left))
            if not buf: break
            dst.write(buf); left -= len(buf)
    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        p = self.path.split('?')[0].lower()
        if p in ('/', '') or p.endswith(('.html', '.js', '.json', '.py')):
            self.send_header('Cache-Control', 'no-store, max-age=0')   # code files are never cached: a replaced index.html always loads fresh
        else:
            self.send_header('Cache-Control', 'no-cache')              # assets: re-check with the server each time (fast 304 if unchanged)
        super().end_headers()
    def log_message(self, *a): pass

class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True; allow_reuse_address = True

os.chdir(os.path.dirname(os.path.abspath(__file__)))
import glob, time
here = os.getcwd()
print('Serving folder :', here)
if os.path.exists('index.html'):
    print('index.html     : last changed', time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(os.path.getmtime('index.html'))), f'({os.path.getsize("index.html")//1024} KB)')
dups = [f for f in glob.glob('index*.html') if f != 'index.html' and f != 'index_perf.html']
if dups:
    print('\n!! WARNING: these look like downloaded copies that did NOT replace index.html:', ', '.join(dups))
    print('!! Delete the old index.html and rename the newest copy to exactly  index.html\n')
print(f'Gallery on http://localhost:{PORT}/index.html  (Ctrl+C to stop)')
try: S(('', PORT), H).serve_forever()
except KeyboardInterrupt: pass
