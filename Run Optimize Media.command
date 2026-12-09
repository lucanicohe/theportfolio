#!/bin/bash
# Optimizes every .mp4 and converts every .mov to .mp4 in assets/clips/ and in each folder inside it (goliath9000, mika_exe, guilty_lane, and any new game folder you add).
# Needs ffmpeg:  brew install ffmpeg
# Extra options (e.g. --max-seconds 12, --force, --lossless) are passed on to optimize-media.sh.
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SH="$SCRIPT_DIR/optimize-media.sh"
CLIPS="$SCRIPT_DIR/assets/clips"
STATUS=0
if [ ! -d "$CLIPS" ]; then echo "assets/clips not found next to this file."; STATUS=1; else
  for d in "$CLIPS" "$CLIPS"/*/; do
    [ -d "$d" ] || continue
    [ -n "$(find "$d" -maxdepth 1 \( -iname '*.mp4' -o -iname '*.mov' \) 2>/dev/null | head -n 1)" ] || continue
    echo "=== $d"
    ( cd "$d" && /bin/bash "$SH" "$@" ) || STATUS=1
  done
fi
printf '\nOptimization finished with exit code %s.\n' "$STATUS"
read -r -p 'Press Return to close this window...' _
exit "$STATUS"
