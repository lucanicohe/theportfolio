#!/bin/bash
cd "$(dirname "$0")"
lsof -ti:8000 | xargs kill 2>/dev/null
(sleep 1 && open "http://localhost:8000/index.html?edit&noperf&t=$(date +%s)") &
python3 serve.py 8000
