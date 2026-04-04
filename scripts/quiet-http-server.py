from __future__ import annotations

import argparse
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit


class QuietStaticHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        return

    def _rewrite_extensionless_html_path(self) -> None:
        parts = urlsplit(self.path)
        request_path = parts.path or "/"
        if request_path.endswith("/") or os.path.splitext(request_path)[1]:
            return

        fallback_path = f"{request_path}.html"
        fallback_fs_path = self.translate_path(fallback_path)
        if not os.path.isfile(fallback_fs_path):
            return

        self.path = fallback_path

    def do_GET(self) -> None:
        self._rewrite_extensionless_html_path()
        super().do_GET()

    def do_HEAD(self) -> None:
        self._rewrite_extensionless_html_path()
        super().do_HEAD()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Quiet static file server")
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--directory", default=".")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    os.chdir(args.directory)
    server = ThreadingHTTPServer((args.bind, args.port), QuietStaticHandler)
    server.serve_forever()


if __name__ == "__main__":
    main()
