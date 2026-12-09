#!/usr/bin/env bash
# Run inside the folder with your .mp4 and .jpg files (the index.html folder).
# Needs ffmpeg:  brew install ffmpeg   (Mac)   |   winget install ffmpeg   (Windows)
#
#   ./optimize-media.sh                      normal: web-optimized videos at 720p (looks the same at the size shown on the site)
#   ./optimize-media.sh --max-seconds 12     overrides the trim: cuts EVERY video to its first 12 s
#   ./optimize-media.sh --no-trim            no cutting at all (full length)
#
# .MOV FILES: every name.mov in the folder becomes name.mp4 (same name) and the .mov is removed afterwards.
# CLIP LENGTH (default): every clip is cut to its first 3 s, except names containing "gameplay": first 12 s.
#   ./optimize-media.sh --lossless           keeps the videos' picture bit-for-bit (only moves the index to the front, no 720p)
#
# Files are optimized IN PLACE: no originals/ backup, no -m.mp4 phone file, no -poster.jpg. Keep your own backup elsewhere.
# The script remembers what it already optimized (.optimize-state), so a second run skips finished files and only
# processes NEW or REPLACED ones (put a new video with the same name in the folder and only that one is redone).
# A video that is still bigger than 720p is NEVER skipped, even if it was marked done before.
#   ./optimize-media.sh --mark-done  one time only: tell the script that everything already in the folder is optimized (no encoding)
#   ./optimize-media.sh --redo artwork.mp4   you replaced this file with a NEW version: redo the file in the folder
#   ./optimize-media.sh --force    redo everything again from the files currently in the folder
#
# WHY THESE SETTINGS (the site shows each video at most 1200 px wide, muted, looping)
#   - 720p (1280 px long side): enough for the size shown, much smaller files
#   - 30 fps max: screen recordings are often 60 fps, which costs about 40% more bytes and nobody sees it in a looping clip
#   - capped quality (CRF + maxrate): quality stays constant, but busy scenes can no longer spike to huge bitrates,
#     which is what makes a video stall while buffering
#   - no audio, faststart (first frame shows before the file finished downloading)
#
# VIDEOS  (every name.mp4 stays ONE file)
#   name.mp4         max 1280 px long side (720p), H.264, CRF 23, max 3.5 Mbit/s
# PICTURES
#   any jpg wider than 1600 px or bigger than 300 KB -> 1600 px wide, high quality, same file name (no HTML change needed)
set -euo pipefail
LOSSLESS=0; TRIM=-1; FORCE=0; MARK=0; REDO=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --lossless) LOSSLESS=1 ;;
    --force) FORCE=1 ;;
    --no-trim) TRIM=0 ;;
    --mark-done) MARK=1 ;;
    --redo) REDO="$REDO|${2:?--redo needs a file name}|"; shift ;;
    --max-seconds) TRIM="${2:?--max-seconds needs a number}"; shift ;;
    --max-seconds=*) TRIM="${1#*=}" ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
  shift
done
shopt -s nocaseglob   # *.mov also finds .MOV
TFLAG=""
# seconds to keep for file $1: --max-seconds / --no-trim win, else 12 for gameplay and 3 for everything else
trim_for() { if [[ "$TRIM" != "-1" ]]; then echo "$TRIM"; else case "$1" in *[Gg]ameplay*) echo 12 ;; *) echo 3 ;; esac; fi; }

# leftovers of an interrupted run (Ctrl+C) must never be treated as real files
find . -maxdepth 1 -name 'tmp_*' -delete 2>/dev/null || true
fsize() { stat -c%s "$1" 2>/dev/null || stat -f%z "$1"; }
STATE=".optimize-state"; touch "$STATE"
recorded() { awk -F'\t' -v n="$1" '$1==n{print $2}' "$STATE"; }
record() { awk -F'\t' -v n="$1" '$1!=n' "$STATE" > "$STATE.tmp"; printf '%s\t%s\n' "$1" "$2" >> "$STATE.tmp"; mv "$STATE.tmp" "$STATE"; }
mb() { awk -v b="$1" 'BEGIN{printf "%.1f MB", b/1000000}'; }
# scale so the LONG side is at most $1 px (works for landscape and portrait), keep even dimensions
fit() { echo "scale='if(gt(iw,ih),min($1,iw),-2)':'if(gt(iw,ih),-2,min($1,ih))':flags=lanczos"; }
# adds ",fps=30" only when the source is faster than 30 fps
fpscap() {
  local r; r=$(ffprobe -v error -select_streams v:0 -show_entries stream=avg_frame_rate -of csv=p=0 "$1" | head -n1 | tr -d ',')
  awk -v r="$r" 'BEGIN{split(r,a,"/"); f=(a[2]>0)?a[1]/a[2]:a[1]; if (f>30.5) printf ",fps=30"}'
}
# long side of the video in px (rotation does not matter for the long side)
longside() { ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$1" | head -n1 | awk -F, '{print ($1>$2)?$1:$2}'; }
enc() { # in out maxside crf maxrate bufsize
  # shellcheck disable=SC2086
  ffmpeg -y -loglevel error -i "$1" $TFLAG -an -vf "$(fit "$3")$(fpscap "$1")" -c:v libx264 -preset slow \
         -crf "$4" -maxrate "$5" -bufsize "$6" -pix_fmt yuv420p -profile:v high -level 4.1 -tag:v avc1 \
         -g 60 -movflags +faststart "$2"
}

# --redo name.ext : forget everything about that file so the one in the folder is optimized again
if [[ -n "$REDO" ]]; then
  IFS='|' read -ra _r <<< "$REDO"
  for n in "${_r[@]}"; do
    [[ -n "$n" ]] || continue
    [[ -f "$n" ]] || { echo "redo: $n not found in this folder"; continue; }
    awk -F'\t' -v n="$n" '$1!=n' "$STATE" > "$STATE.tmp" && mv "$STATE.tmp" "$STATE"
    echo "redo   $n: will be optimized again"
  done
fi

if [[ $MARK == 1 ]]; then
  for f in *.mp4; do
    [[ -e "$f" && "$f" != *-m.mp4 && "$f" != tmp_* ]] || continue
    record "$f" "$(fsize "$f")"; echo "marked $f"
  done
  for f in *.jpg *.jpeg; do
    [[ -e "$f" && "$f" != *-poster.jpg ]] || continue
    record "$f" "$(fsize "$f")"; echo "marked $f"
  done
  echo "Done. Everything above counts as optimized now. Run it normally from now on."; exit 0
fi

for f in *.mp4 *.mov; do
  [[ -e "$f" ]] || continue
  [[ "$f" == *-m.mp4 ]] && continue
  [[ "$f" == tmp_* ]] && continue
  ismov=0; case "$f" in *.[Mm][Oo][Vv]) ismov=1 ;; esac
  base="${f%.*}"; outf="$base.mp4"
  cur=$(fsize "$f"); ls_px=$(longside "$f"); ls_px=${ls_px:-0}
  big=0; if [[ $LOSSLESS == 0 ]] && (( ls_px > 1280 )); then big=1; fi   # still above 720p: always redo
  if [[ $ismov == 0 && $FORCE == 0 && $big == 0 && "$(recorded "$f")" == "$cur" ]]; then
    echo "skip   $f (already optimized)"
    continue
  fi
  TRIM_F=$(trim_for "$f"); TFLAG=""; if [[ "$TRIM_F" != "0" ]]; then TFLAG="-t $TRIM_F"; fi
  size="$cur"
  codec=$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of csv=p=0 "$f" | head -n1 | tr -d ',')

  if [[ $LOSSLESS == 1 && "$codec" == "h264" ]]; then
    # shellcheck disable=SC2086
    ffmpeg -y -loglevel error -i "$f" $TFLAG -an -c:v copy -movflags +faststart "tmp_$outf"; how="lossless faststart"
  else
    enc "$f" "tmp_$outf" 1280 23 3500k 7000k; how="720p web quality"
    if [[ $ismov == 0 && "$codec" == "h264" && "$TRIM_F" == "0" ]] && (( ls_px <= 1280 )) && (( $(fsize "tmp_$outf") >= size )); then
      ffmpeg -y -loglevel error -i "$f" -an -c:v copy -movflags +faststart "tmp_$outf"; how="already small: faststart only"
    fi
  fi
  mv "tmp_$outf" "$outf"
  [[ $ismov == 1 ]] && rm -f "$f"
  out=$(fsize "$outf"); record "$outf" "$out"
  [[ "$TRIM_F" != "0" ]] && how="$how, first ${TRIM_F}s"
  echo "video  $f -> $outf: $(mb "$size") -> $(mb "$out") ($how)"
  if (( out > 10000000 )); then echo "       tip: still big. Try  ./optimize-media.sh --max-seconds 6"; fi
done

for f in *.jpg *.jpeg; do
  [[ -e "$f" ]] || continue
  [[ "$f" == *-poster.jpg ]] && continue
  [[ "$f" == tmp_* ]] && continue
  size=$(fsize "$f")
  [[ $FORCE == 0 && "$(recorded "$f")" == "$size" ]] && continue   # already done
  w=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$f" | head -n1 | tr -dc '0-9'); w=${w:-0}
  if (( w > 1600 || size > 300000 )); then
    # -map 0:v:0 = only the main picture (phone photos can carry extra images that confuse ffmpeg)
    if ! ffmpeg -y -loglevel error -i "$f" -map 0:v:0 -vf "scale='min(1600,iw)':-2:flags=lanczos" -map_metadata -1 -q:v 4 "tmp_$f"; then
      rm -f "tmp_$f"; echo "image  $f: could not be compressed, kept as is"; record "$f" "$size"; continue
    fi
    if (( $(fsize "tmp_$f") < size )); then mv "tmp_$f" "$f"; echo "image  $f: $((size/1000)) KB -> $(( $(fsize "$f")/1000 )) KB"
    else rm "tmp_$f"; echo "image  $f: already small, kept"; fi
    record "$f" "$(fsize "$f")"
  fi
done
echo "Done. Upload ALL new .mp4 and .jpg files next to index.html."
