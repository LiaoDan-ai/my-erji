#!/usr/bin/env python3
"""
开发用静态服务器（替代 python -m http.server）

为什么不用 http.server：
它不发送 Cache-Control，浏览器会按启发式规则缓存 ES 模块，
导致「代码改了但页面报旧模块的错」这类幽灵问题（本项目已踩两次）。

本服务器：
  · 全部响应带 Cache-Control: no-store，浏览器每次都拿最新文件
  · 正确的 MIME（.js → text/javascript，否则 ES 模块会被拒）
  · 打印请求日志，便于判断「到底是哪一次请求拿到了旧文件」

用法：python tools/serve.py [端口]
"""
import sys
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8777


class Server(ThreadingHTTPServer):
    # 默认请求队列只有 5，浏览器并发预缓存时会溢出成 ERR_CONNECTION_REFUSED
    request_queue_size = 128
    daemon_threads = True


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.json': 'application/json',
        '.webmanifest': 'application/manifest+json',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
        '.png': 'image/png',
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stdout.write('%s - %s\n' % (self.address_string(), fmt % args))
        sys.stdout.flush()


if __name__ == '__main__':
    print(f'日记本开发服务器 → http://127.0.0.1:{PORT}/   （根目录 {ROOT}）')
    print('已禁用缓存，改完代码刷新即可看到最新效果。Ctrl+C 停止。\n')
    Server(('0.0.0.0', PORT), Handler).serve_forever()
