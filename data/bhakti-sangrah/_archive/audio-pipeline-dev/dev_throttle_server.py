"""Dev-only static server for playback tests: HTTP Range support + throttle (bytes/s) so a long clip is NOT fully buffered, letting us cut the connection mid-stream.
Usage: python dev_throttle_server.py <port> <bytes_per_sec>   (serves ../audio-poc, binds 127.0.0.1)"""
import os, sys, time, re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "audio-poc"); RATE = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.translate_path(self.path)
        if not (p.endswith(".mp3") and os.path.isfile(p)): return super().do_GET()
        size = os.path.getsize(p); m = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range", "")); a, b = 0, size - 1
        if m: a = int(m[1] or 0); b = int(m[2]) if m[2] else size - 1
        self.send_response(206 if m else 200); self.send_header("Content-Type", "audio/mpeg"); self.send_header("Accept-Ranges", "bytes"); self.send_header("Content-Length", str(b - a + 1))
        if m: self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
        self.end_headers()
        try:
            with open(p, "rb") as f:
                f.seek(a); left = b - a + 1
                while left > 0:
                    c = f.read(min(RATE // 4, left)); self.wfile.write(c); self.wfile.flush(); left -= len(c); time.sleep(.25)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError): pass
ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
