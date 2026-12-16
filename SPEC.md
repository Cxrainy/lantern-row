# LANTERN ROW — build spec (frozen 2026-12-15 12:20 CST, after the 12:00 opening)

Title: LANTERN ROW — 6 scenes, 42 differences, 3 hint lanterns, one moonlit night.
A spot-the-difference game at a moonlit lantern fair. Original art, names and
sounds; pure Canvas 2D, zero dependencies, zero network requests, keyboard + mouse.

## Kit facts verified from RULES.txt (2026-12-15 12:12 CST)
- No entry fee mentioned anywhere in RULES.txt or on the bounty page.
- Quota: at most 10 submissions per UTC day, 20 total; rejected ones count.
  Plan: 4 submissions aligned to blind rounds (17:15 / 23:15 / 05:30 / 11:00 CST) + emergency.
- Earlier entry can be picked as final: `node cli/makefun.mjs final <slug> <submission_id>`,
  `--clear` undoes the pick. Latest counts otherwise.
- No local grading: scorer is server-side only ("Grade locally: scorer stays on the server").
  Local gate = `node cli/makefun.mjs check --kit . --repo <repo> --transcripts <bundle>`.
- Screenshots: 3-4 PNG/JPEG, each <=256 KiB, long side <=1280, short side >=480.
  Ours: 1280x800 JPEG, target <200 KiB. First by name is the cover.
- Transcript gate: sessions must start at/after 2026-12-15T04:00:00Z; >=30% authored lines,
  <=40% unwritten; Muse app sessions need usage rows via bundle --muse-usage;
  a file needs >=2 writes (thinking_revised). Code pasted from an API tool result counts
  as copied, so game code is authored directly in agent write/edit calls; external models
  advise and review, they do not supply verbatim code.
- vendor/makefun-game.ts copied unchanged; main.ts copies game/ + screenshots/ to /output
  and writes dossier.json via buildDossier. LICENSE (OSI) at root.
- GitHub repo public, created after opening; owner Cxrainy is the linked GitHub login,
  so no .makefun/owner.json claim file is required (add one anyway once wallet exists
  if check asks).
- login connects a local Solana keypair to @cxrainys (approval link); private key file
  mode 600, never printed or committed.

## Core loop
Title -> pick a scene (all 6 scenes open from the start, replayable in any order) -> two near-identical
panels side by side -> click/tap or keyboard-crosshair + Space on a difference in either
panel -> gold ring marker appears on BOTH panels, remaining counter drops, combo grows.
Wrong click: red ripple, -25 points, combo resets, small time penalty shown. H / hint
button spends one of 3 hint lanterns: an unfound difference pulses. P pauses (panels
covered). Find all -> settlement: time, mistakes, hints used, score, 1-3 stars, best
score in localStorage, Next scene / Replay / Title.

Scoring: +100 per find, +20 x combo step (combo = consecutive finds), -25 mistake,
hint -40, finish bonus = max(0, par - seconds) x 2. Timer counts up; par per scene.

## Scenes and difference budget (42 total)
1. Lantern Row — 7 differences, par 120s. Market street, 8 stalls.
2. River of Lights — 7 differences, par 150s. Bridge, boats, river lanterns.
3. Temple Garden — 7 differences, par 180s. Pagoda, pines, stone lanterns.
4. Kite Hill Fair — 7 differences, par 195s. Kites over the fairground.
5. Harbor of Boats — 7 differences, par 220s. Lanterns on the water.
6. Moon Gate Court — 7 differences, par 245s. The last courtyard.
Difference kinds: remove, add, recolor, move, resize, relabel (sign glyph).
Difficulty rises by smaller targets and subtler recolors, never by unfair pixel hunts:
every hit radius >= 26 panel units (panel space 1000x625).

## Interface contract (frozen; only the coordinator changes it)
Panel space: x 0..1000, y 0..625. A scene is data:
  Scene = { id, name, tag, par, sky:[top,bottom], elements:[Element], diffs:[Diff] }
  Element = { id, kind, x, y, w, h, c (main color), c2?, glyph?, flip? }
    kind in: moon, star, cloud, roof, wall, stall, awning, lantern, sign, crate, jar,
             table, cat, bird, boat, bridge, tree, pine, pagoda, stone, lamp, person,
             banner, window, reflection, hill, tower, gate, drum, umbrella, kite
  Diff = { id, el (element id), op, ... } op in remove|add|recolor|move|resize|relabel;
    add carries a full Element; recolor carries c/c2; move carries dx,dy;
    resize carries s (scale); relabel carries glyph.
    Every diff also carries hit:{x,y,r} in panel space (center + radius).
Renderer: drawPanel(ctx, scene, side) where side 0 = original, 1 = altered
  (diffs applied). Same code path both sides; deterministic, no Math.random at draw
  time (seeded by element id), ambient animation only via a t parameter that never
  moves a difference target.
Logic (pure, unit-tested): applyDiffs(scene)->elements; hitTest(scene, found, x, y)
  -> diffId|null; scoreFind/combo/mistake/hint; starsFor(...); remaining(scene, found).
State machine: title -> play <-> pause -> win -> (next|replay|title); level select on title.
Shot modes (deterministic, for screenshots): ?shot=play (scene 1, 3 found, 4 remain,
  cover), ?shot=title, ?shot=late (scene 3, 2 found), ?shot=win (scene 2 settlement).
  Shots freeze ambient animation at a fixed t and hide the cursor.

## File ownership (one writer per file)
- game/src/scenes.js   scene + difference data (all 6 scenes)
- game/src/render.js   Canvas painter for every element kind + panel frame
- game/src/logic.js    pure logic (diffs, hit test, scoring, stars)
- game/src/main.js     UI/HUD/state machine/input/audio/shot modes (integrator)
- game/index.html      shell + CSS
- tests/logic.test.mjs node --test unit tests for logic + scene validity
- main.ts, serve.ts, shots.json, README.md  integrator
- vendor/makefun-game.ts  kit copy, never edited

## Screenshot spec (1280x800, judged first)
1-play.jpg (cover): scene 1 mid-game, 3 gold rings on both panels, several unfound,
  big "4 LEFT" counter, score/timer/hint lanterns readable at thumbnail size.
2-title.jpg: title art, six scene cards, how-to line. 3-late.jpg: scene 6 in play.
4-win.jpg: scene 2 settlement with stars and score. Large type, high contrast, no tiny text.

## Non-goals / cut order
No accounts, no network, no libraries, no build step. Cut order if behind:
ambient animation -> extra scene polish -> combo flair. Never cut: markers, counter,
hints, pause, keyboard play, settlement, screenshot quality.

## Acceptance (G2 before every submission)
node --test green; headless smoke: load, click a known difference, counter drops,
win path reachable, zero console errors; 4 screenshots meet size/dims; bundle + check
pass; commit tagged; ledger entry (time/SHA/check/submission).

## SPEC v2 Addendum (claude-haiku-5-5, OpenCode Go; pars aligned by coordinator)

Changes from v1:

- Scene count raised from 3 to 6: Lantern Row, River of Lights, Temple
  Garden, Kite Hill Fair, Harbor of Boats, Moon Gate Court.
- Par times: 2:00, 2:30, 3:00, 3:15, 3:40, 4:05 — strictly rising with
  difficulty. Differences: 7 per scene, 42 total. Hint lanterns: 3 per scene.
- All in-scene signage and UI labels use English capital letters. No CJK
  characters anywhere in the project.
- Title screen shows a 3x2 grid of six scene cards, each with name, tag,
  par, and best score.

Screenshot plan:

- Cover: Scene 1 (Lantern Row), mid-game, 3 found and 4 left.
- Title: six-card grid.
- Late game: Scene 6 (Moon Gate Court), combo meter active.
- Win: Scene 2 (River of Lights), settlement with stars and score.

Acceptance gate (all must pass before submission):

1. All six scenes load and play to completion with 7 differences each.
2. Keyboard controls work: arrows, Space, H, P, M, R.
3. Scoring matches spec: wrong click -25, hint -40, combo applied.
4. Best scores persist across reload via localStorage.
5. No external dependencies; runs from a single page on Canvas 2D.
6. Signage text is fully English in every scene.
7. Screenshot plan images captured and matched to the listed scenes.

## SPEC v3 Addendum (The Lantern Thief rebrand)
- Direction: rebrand to THE LANTERN THIEF / SEVEN SPARKS. Story: moon fox stole the fair's light; each find relights 1 of 7 lanterns; scene clear = all 7 relit, fox escapes with moon. Keep 6 scenes x 7 diffs (42 total), logic and scene data unchanged. English-only copy.
- Title screen: giant cream moon; orange/plum fox silhouette crossing moon, carrying lantern pole; amber PLAY; 6 compact scene chips (name + par).
- Play HUD: slim top strip (~64-72px) with 7 lantern lamps (amber lit / dim) showing x/7; compact score/time/streak chips. Say "streak", not combo.
- Panels enlarged; thin bottom message bar (~56px); reduced padding/captions.
- Found markers: cyan #24E6FF thick ring + white check badge on BOTH panels. Amber reserved for progress/CTA.
- Scoring unchanged: +100 per find; +20 per streak step; wrong click -25 and breaks streak; hint lantern -40 pulses unfound diff; finish bonus for beating par; 1-3 stars; best score in localStorage per scene.
- Win screen: fox+moon motif; "ALL 7 LANTERNS RELIT!"; 7/7; stars; compact stats; Next / Replay / Title buttons.
- Palette: ink #0B0718, indigo #15123A, plum #4B1D6B, cream #FFE7A3, amber #FFB21A, fox orange #FF6B1A, cyan #24E6FF. Saturation raised; brighter awnings/lanterns; stronger moon glow.
- Screenshots (1280x800):
  - Play: scene 1, 3 found with cyan rings, 3/7 lamps lit, streak visible.
  - Title: fox/moon.
  - Late: scene 6, 6 found, 6/7 lamps.
  - Win: ALL 7 LANTERNS RELIT.
- README badges unchanged (BADGES-UNCHANGED placeholder).
