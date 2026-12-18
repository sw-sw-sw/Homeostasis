#!/usr/bin/env python3
"""Agony of Evolution のためのローカルサーバー。

このフォルダーを http://localhost:8000/ で配信し、Edit / Arrange 画面から
patterns/ と timeline.json に直接保存できるようにする（ファイル選択のダイアログは出ない）。

使い方:
    cd agony_of_evolution
    python3 serve.py
    # → Play（完成版）  http://localhost:8000/index.html
    #   Edit（パターン） http://localhost:8000/_index.html
    #   Arrange（並べる） http://localhost:8000/arrange.html（終了は Ctrl+C）

書き込めるのは patterns/*.json、patterns/index.json、timeline.json だけ。
自分のマシンからの接続（127.0.0.1）だけを受け付ける。
"""
import http.server
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PATTERNS = os.path.join(HERE, "patterns")
INDEX = os.path.join(PATTERNS, "index.json")
TIMELINE = os.path.join(HERE, "timeline.json")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
MAX_BYTES = 200_000

# パターンの id は「作者_名前」。ファイル名になるので半角の英小文字・数字・ハイフンだけ
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}_[a-z0-9][a-z0-9-]{0,59}$")
PARAM_KEYS = {"hold", "smooth", "len", "grow", "shrink", "freq", "spread", "gap",
              "branch", "root", "vary", "fade", "ring", "jag", "wobble"}


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def check_pattern(p):
    """パターンの形を確かめる。問題があれば理由の文字列を返す（値の範囲は画面側で確かめる）"""
    if not isinstance(p, dict):
        return "JSON のオブジェクトではありません"
    if not isinstance(p.get("id"), str) or not ID_RE.match(p["id"]):
        return "id は「作者_名前」の形で、半角の英小文字・数字・ハイフンだけにしてください"
    if not isinstance(p.get("author"), str) or not p["author"].strip():
        return "作者名がありません"
    params = p.get("params")
    if not isinstance(params, dict):
        return "params がありません"
    unknown = set(params) - PARAM_KEYS
    if unknown:
        return "知らない項目があります: " + ", ".join(sorted(unknown))
    bad = [k for k, v in params.items() if not is_num(v)]
    if bad:
        return "数値でない項目があります: " + ", ".join(sorted(bad))
    return None


def check_timeline(t):
    if not isinstance(t, dict) or not isinstance(t.get("cues"), list):
        return "cues がありません"
    for c in t["cues"]:
        if not isinstance(c, dict) or not is_num(c.get("t")) or not isinstance(c.get("pattern"), str):
            return "キューの形が正しくありません"
        if "xfade" in c and not is_num(c["xfade"]):
            return "xfade が数値ではありません"
    return None


def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    os.replace(tmp, path)


def rebuild_index():
    """patterns/ の中身の一覧を patterns/index.json に書く（GitHub Pages ではフォルダーを一覧できないため）"""
    os.makedirs(PATTERNS, exist_ok=True)
    items = []
    for name in sorted(os.listdir(PATTERNS)):
        if not name.endswith(".json") or name == "index.json":
            continue
        try:
            with open(os.path.join(PATTERNS, name), encoding="utf-8") as f:
                p = json.load(f)
        except (OSError, ValueError):
            continue
        if check_pattern(p) or p["id"] + ".json" != name:
            continue
        items.append({"id": p["id"], "name": p.get("name") or p["id"], "author": p["author"]})
    data = {"app": "Agony of Evolution", "version": 2, "patterns": items}
    # 変わっていなければ書き直さない（git に余計な差分を出さない）
    try:
        with open(INDEX, encoding="utf-8") as f:
            if json.load(f) == data:
                return
    except (OSError, ValueError):
        pass
    write_json(INDEX, data)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=HERE, **kwargs)

    def end_headers(self):
        # 音声以外（html・js・json）は毎回読み直させる。古い sketch.js がブラウザに残ると画面が崩れるため
        if not self.path.split("?")[0].lower().endswith((".wav", ".mp3")):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        # 画面はこれに答えがあれば「serve.py で開いている＝保存できる」と判断する
        if self.path.split("?")[0] == "/api/ping":
            self.send_json(200, {"ok": True})
            return
        super().do_GET()

    def send_head(self):
        # 音声の早送り・巻き戻しのため、Range（ファイルの一部だけ要求）に対応する
        rng = self.headers.get("Range")
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        try:
            unit, spec = rng.split("=", 1)
            start_s, end_s = spec.split(",")[0].strip().split("-", 1)
            size = os.path.getsize(path)
            if start_s == "":
                start, end = max(0, size - int(end_s)), size - 1
            else:
                start = int(start_s)
                end = int(end_s) if end_s else size - 1
            end = min(end, size - 1)
            if unit.strip() != "bytes" or start > end:
                raise ValueError
        except ValueError:
            self.send_error(416)
            return None
        f = open(path, "rb")
        f.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.end_headers()
        self._range_left = end - start + 1
        return f

    def copyfile(self, source, outputfile):
        left = getattr(self, "_range_left", None)
        if left is None:
            return super().copyfile(source, outputfile)
        self._range_left = None
        while left > 0:
            chunk = source.read(min(65536, left))
            if not chunk:
                break
            try:
                outputfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError):
                break
            left -= len(chunk)

    def read_body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BYTES:
            self.send_json(413, {"error": "大きすぎます"})
            return None
        try:
            return json.loads(self.rfile.read(n).decode("utf-8"))
        except ValueError:
            self.send_json(400, {"error": "JSON として読めません"})
            return None

    def do_POST(self):
        route = self.path.split("?")[0]
        if route == "/api/patterns":
            # { "pattern": {...}, "overwrite": true/false }
            body = self.read_body()
            if body is None:
                return
            p = body.get("pattern") if isinstance(body, dict) else None
            err = check_pattern(p)
            if err:
                self.send_json(400, {"error": err})
                return
            path = os.path.join(PATTERNS, p["id"] + ".json")
            if os.path.exists(path) and not body.get("overwrite"):
                self.send_json(409, {"error": "同じ id のファイルがすでにあります", "exists": True})
                return
            os.makedirs(PATTERNS, exist_ok=True)
            write_json(path, p)
            rebuild_index()
            self.send_json(200, {"ok": True, "id": p["id"]})
        elif route == "/api/timeline":
            body = self.read_body()
            if body is None:
                return
            err = check_timeline(body)
            if err:
                self.send_json(400, {"error": err})
                return
            write_json(TIMELINE, body)
            self.send_json(200, {"ok": True})
        else:
            self.send_error(404)


if __name__ == "__main__":
    rebuild_index()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Play: http://localhost:{PORT}/index.html　Edit: http://localhost:{PORT}/_index.html　"
          f"Arrange: http://localhost:{PORT}/arrange.html（終了は Ctrl+C）")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
