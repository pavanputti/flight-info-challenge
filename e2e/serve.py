"""Serve Angular's built routes locally for the two-tab Chrome test."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit


class DemoHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/admin/") or urlsplit(self.path).path in ("/transport", "/transport/guest", "/login", "/flight", "/itineraries"):
            self.path = "/index.html"
        super().do_GET()


ThreadingHTTPServer(("127.0.0.1", 4200), DemoHandler).serve_forever()
