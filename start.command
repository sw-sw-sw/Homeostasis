#!/bin/bash
# ダブルクリックで serve.py を起動し、ブラウザで完成版（index.html）を開く。終了はこのウィンドウで Ctrl+C。
# Edit は http://localhost:8000/_index.html（tune.command）、Arrange は http://localhost:8000/arrange.html（arrange.command）。
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8000/index.html") &
python3 serve.py
