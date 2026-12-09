#!/bin/bash
# Double-click = bake fresh lightmaps for the gallery. Takes about 30-60 seconds. No Blender needed.
# Reads assets/museum.glb + tools/lights.json, writes assets/lightmaps/museum_lm.webp and ground_lm.webp.
# Extra options go through, e.g. add  --fast  for a quick test bake, or  --ao 0  to switch corner darkening off.
cd "$(dirname "$0")" || exit 1

pause() { echo; read -r -p "Press Return to close this window..." _; }

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 was not found. In Terminal run:  xcode-select --install   (then double-click this file again)"
  pause; exit 1
fi

PY=python3
if ! python3 -c "import numpy, PIL" >/dev/null 2>&1; then
  echo "First run: installing numpy + Pillow into tools/.venv (needs internet, once only)..."
  if [ ! -x tools/.venv/bin/python ]; then python3 -m venv tools/.venv || { echo "Could not create tools/.venv"; pause; exit 1; }; fi
  tools/.venv/bin/python -m pip install --quiet --upgrade pip numpy pillow || { echo "Install failed. Check your internet connection and try again."; pause; exit 1; }
  PY=tools/.venv/bin/python
fi

if [ ! -f assets/museum.glb ]; then echo "assets/museum.glb not found next to this file."; pause; exit 1; fi

"$PY" tools/bake_lights.py "$@"
STATUS=$?
if [ $STATUS -eq 0 ]; then
  echo
  echo "Baked. Starting the gallery so you can look at it..."
  (sleep 1 && open "http://localhost:8000/index.html?t=$(date +%s)") &
  lsof -ti:8000 | xargs kill 2>/dev/null
  python3 serve.py 8000
else
  echo; echo "The bake failed (exit code $STATUS). Send the text above to the AI."
  pause
fi
exit $STATUS
