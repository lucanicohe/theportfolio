#!/bin/bash
cd "$(dirname "$0")"
EXTRA=$(ls serve.py optimize-media.sh layout.json 2>/dev/null)
TOOLS=""; [ -d tools ] && TOOLS="tools"
SRC=""; [ -d source ] && SRC="source"
PAGESRC=""; [ -d src ] && PAGESRC="src"
rm -f gallery_code.zip gallery_full.zip
# code zip: no clips, no source
zip -rq gallery_code.zip index.html AGENTS.md README.md *.command $EXTRA $TOOLS $PAGESRC assets -x "assets/clips/*" "*.DS_Store" "tools/.venv/*" "*/__pycache__/*" "*.previous"
# full zip: everything, plus source (.blend / GIMP files); Blender backup files are left out
zip -rq gallery_full.zip index.html AGENTS.md README.md *.command $EXTRA $TOOLS $PAGESRC assets $SRC -x "*.DS_Store" "*.blend1" "*.blend2" "tools/.venv/*" "*/__pycache__/*" "*.previous"
echo "made gallery_code.zip and gallery_full.zip"
