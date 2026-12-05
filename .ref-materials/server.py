import http.server, socketserver, functools, os

ROOT = r"D:\yiyou\酒馆\MomentTheatre-Plus"

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
    }
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("127.0.0.1", 8391), Handler) as httpd:
    print("serving", ROOT, "on 8391")
    httpd.serve_forever()
