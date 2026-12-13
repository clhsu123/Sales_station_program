"""Loopback preview of synthetic UI only. Never serves the repository root."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from mimetypes import guess_type
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    '/presales/': {'index.html', 'editor.css', 'app.js', 'artwork.js', 'deck.js', 'mark.svg',
                   'offline.js', 'sw.js', 'pdf.js'},
    '/field/': {'index.html', 'capture.js', 'field.css', 'sw.js', 'transfer.js',
                'review.html', 'review.css', 'review.js'}
}


class Demo(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        for prefix, allowed in FILES.items():
            if not path.startswith(prefix):
                continue
            name = path[len(prefix):] or 'index.html'
            if name not in allowed:
                break
            file = ROOT / prefix.strip('/') / name
            if file.is_symlink() or not file.is_file():
                break
            content = file.read_bytes()
            self.send_response(200)
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Type', guess_type(name)[0] + '; charset=utf-8')
            self.send_header('Content-Length', str(len(content)))
            self.end_headers()
            self.wfile.write(content)
            return
        self.send_error(404)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 4173), Demo) as server:
        for page in ('presales/', 'field/', 'field/review.html'):
            print('http://127.0.0.1:4173/' + page, flush=True)
        server.serve_forever()
