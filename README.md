# Gallery (three.js r128)
1. Double-click Open_Gallery.command (needs python3).
2. Code lives in index.html only; assets/ is generated from source/.
3. Put the original mp4 clips in source/clips/ (they were not in the zip).
4. Run `python3 tools/build_assets.py` to rebuild assets/ (webp textures, 720px clips).
5. Add ?debug to the URL for the live performance overlay. Press Ü at localhost to save gallery_report.json, the one file to send to an agent.
6. pack.command makes gallery_code.zip (no clips) and gallery_full.zip.
7. Pixel ratio goes up to native (max 2); MSAA is off at ratio >= 1.5.
8. Only the nearest clip plays; the others are paused.
9. Lightmaps: assets/lightmaps/*.webp. To re-bake them after the museum or the lights change, double-click Bake_Lights.command (about 30-60 s, no Blender; reads assets/museum.glb + tools/lights.json, backs up the old maps as *.previous on the first run). Baked lighting is ON by default; add ?nobake to the address to see the slow live-light version.
   Hall extended by one 8 m bay (museum.glb): a recess room between mika.exe and Guilty Lane, cloned from the statue room, with the dance stage inside. The clone shares the statue bay's museum_lm.webp regions (same light layout, 16 m apart); ground_lm.webp was widened by 8 m to match.
10. Original files are kept untouched in source/.


all creative and design decisions of the portfolio and the games in it were my own, as a pioneer of new technologies i use AI as a tool to help me with my artistic vision, not to be replaced by it.