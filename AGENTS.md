# AGENTS.md

Short guide for AI agents (and humans) working on this portfolio. Read this first; it is cheaper than reading the code.

## What this is

Luca Helgert's portfolio: a real-time 3D museum built with three.js r128, WebGL and baked lightmaps.
`index.html` is the whole app, but it is **generated**. Never edit it by hand.

## Golden rules

1. **Edit `src/page/*` and rebuild.** `index.html` is assembled from `src/page/` by `tools/build_page.py`.
   - `python3 tools/build_page.py` -> rebuild `index.html`
   - `python3 tools/build_page.py --check` -> is `index.html` up to date?
2. **Never edit `assets/` by hand.** Surface textures (wood, plaster, marble, stone, grass...) come from `python3 tools/make_textures.py` (real sRGB colours, seamless, 1-2K; the page decodes exactly those as sRGB in `30-museum.js`). It is generated from `source/` by `tools/build_assets.py` (webp textures, 720px clips).
   Lightmaps in `assets/lightmaps/` are baked by `Bake_Lights.command` (reads `assets/museum.glb` + `tools/lights.json`).
3. **`source/` holds the untouched originals** (blend files, clips). Do not change them.
4. **`old/` is a graveyard.** Ignore it.
5. Keep the existing dense style and the comments. Comments in this codebase carry design knowledge ("why"), not noise.

## Where things live (`src/page/`)

| file | contents |
|---|---|
| `00-head.html` | `<head>`, meta/SEO/JSON-LD, CSS, nav buttons |
| `10-config.js` | clip paths, quality settings, renderer, adaptive resolution, light ladder |
| `11-post.js` | post pass: bloom on lamp glass (only values brighter than white bloom), vignette, dither; falls back to the plain render by itself (`?nopost` = off) |
| `20-textures-lighting.js` | canvas texture helper, sky, lights, light-pool decals |
| `30-museum.js` | `assets/museum.glb` loading, baked-lightmap switching, mesh merging |
| `40-building-doors.js` | building constants, recess-room lights, doors |
| `45-intro-paintings.js` | portrait texture, hologram shader |
| `50-plaques.js` | `museumCard()` (the plaque text layout helper), bio plaque, video frame, Goliath buttons |
| `55-games.js` | `mkGame()` factory, Mika.exe / Guilty Lane / Squid Simulator, dance stage, golem |
| `60-skeleton.js` | the skeleton character and its plaque, hit planes |
| `65-kobaton.js` | the Kobaton character model |
| `70-camera-paths.js` | camera waypoints, floor heights, path data, `pose()`, `tick()` |
| `75-video-debug.js` | video gating, `?debug` overlay |
| `78-dance-painter.js` | dancing, painter animation, the main `idle()` loop |
| `80-jump.js` | painting jump-in / jump-out |
| `82-nav-ui.js` | on-screen arrows, tiny topic arrows, navigation state machine |
| `85-click.js` | what a click does in every state |
| `90-size-init.js` | resize, initial pose |
| `95-agent-report.js` | the `gallery_report.json` recorder (`?debug`, `Ü` to save) |

## Useful commands

```bash
python3 tools/symbols.py              # every top-level symbol with file:line - use this before grepping
python3 tools/symbols.py plaque       # filter by name
python3 tools/check.py               # rebuild check + JSON + python + JS syntax, short output
python3 serve.py                     # local server (Range requests, video streaming) -> http://localhost:8000
```

macOS double-click launchers: `Open_Gallery.command`, `Edit_Gallery.command` (`?edit` layout editor), `Bake_Lights.command`, `pack.command`.

## Debugging without guessing

- Add `?debug` to the URL for a live FPS/draw-call overlay.
- On localhost the perf recorder is always on; press `Ü` (or `?debug` / `?perf` on a live site) to save
  `gallery_report.json` next to `index.html`. **That JSON is the one file to hand to an agent** instead of logs:
  frame times, device, GPU, scene stats, errors, state, videos.
- `window.__report()` returns the same object.
- `?nobake` shows the slow live-light version; `?pr=1.5`, `?aa=1`, `?ks=2&kp=2` pin quality settings.

## Moving things (layout.json)

Plaque and character positions are overridable from `layout.json` (repo root, `{"version":1,"targets":{...}}`).
Only overrides are stored; missing targets keep their code defaults.

- Edit visually: `Edit_Gallery.command` opens `index.html?edit` with transform gizmos (W move, E rotate, R scale, X snap, G grid;
  right-drag looks around, WASD flies, wheel dollies). Select an object, drag it, then press **Export**.
  **Bake lights** saves the light changes, re-bakes the lightmaps and reloads.
  Export writes the files through `serve.py` (`/save-layout`, `/save-lights`, `/bake`), so the local server must be running.
- Or edit `layout.json` by hand - it is a tiny file and the cheapest thing for an agent to change.
- Target names: `plaque.bio`, `plaque.goliath`, `plaque.skeleton`, `plaque.mika`, `plaque.guilty`, `plaque.squid`,
  `stand.bio`, `stand.section.<s d e>`, `buttons.<game>` (colour props), `kobaton.start`, `kobaton.rest.<spot>` (`c l r m g q e d`).
- Light entries (`light.*`) are not stored in layout.json: the editor edits the lights themselves in `tools/lights.json`.
- Baked lighting does not follow a moved object: re-run the bake (the editor's Bake lights button, or `Bake_Lights.command`) after big moves.

## Conventions

- Museum object names in Blender use tags: `_nocast` (no shadow), `_cast` (always shadow), `_nomerge` (own draw call).
  `REF_*` objects are position markers only and are removed at load.
- Materials named `unlit*` or `*_metal` are not baked.
- `tools/museum_edit.py` edits `museum.glb` from Python (no Blender); `tools/build_intro_bay.py` is a real example.
  `museum.glb` is built up in order: `build_intro_bay.py` (from `museum_base.glb`), `build_red_room.py`,
  `inset_lightmap_uvs.py` (stops atlas edge bleed on flat walls), `room_floor_wood.py`. After that, re-bake the lightmaps.
- Clips live in `assets/clips/<folder>/`; add a game prefix in `CLIP_FOLDERS` (`10-config.js`).
- The page must keep working through a web server (`serve.py`), never `file://` (GLB fetch fails there).

## Token tips for agents

- Find code with `tools/symbols.py`, then read only the matching `src/page/` file and the few lines around the hit.
- Do not read `assets/`, `source/`, `old/` or binary files.
- Do not dump whole logs; `tools/check.py` and `gallery_report.json` are already short.
- One-purpose scripts (like `tools/build_intro_bay.py`) beat hand-editing generated data.
