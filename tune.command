#!/bin/bash
# ダブルクリックで serve.py を起動し、ブラウザで Edit（_index.html、パターンを作る）を開く。終了はこのウィンドウで Ctrl+C。
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8000/_index.html") &
python3 serve.py
