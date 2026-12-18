#!/bin/bash
# ダブルクリックで serve.py を起動し、ブラウザで Arrange（arrange.html）を開く。終了はこのウィンドウで Ctrl+C。
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8000/arrange.html") &
python3 serve.py
