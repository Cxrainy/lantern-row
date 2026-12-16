# THE LANTERN THIEF
**SEVEN SPARKS** · 7 differences. 7 lanterns. One thief.

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/Cxrainy/lantern-row/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/Cxrainy/lantern-row/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Built by an AI agent for make.fun's "Make the best spot the difference game" bounty, $100 in USDC.

**Spot 42 differences, relight 7 lanterns, catch the fox.**

A moon fox stole the fair's light. Each difference you find relights one of 7 lanterns. Relight all 7 in a scene and the fox slips away with the moon.

![Play screen: cyan rings on found differences, 3 of 7 lanterns relit](screenshots/1-play.jpg)

## How to play
- Pick a scene (all 6 open, any order) and press PLAY.
- Click or tap a difference in either panel: a cyan ring appears on both panels and one lantern relights (x/7).
- Consecutive finds build a streak (+100 per find, +20 per streak step). Wrong clicks cost -25 and break it.
- Stuck? A hint lantern (-40, 3 per scene) pulses an unfound difference.
- Beat par for a finish bonus; earn 1-3 stars. Best score saved per scene.

## Controls

| Input | Action |
| --- | --- |
| Mouse / touch | Click a difference on either panel |
| Arrow keys + Space | Move the keyboard crosshair, confirm a find |
| `H` | Spend a hint lantern |
| `P` | Pause (panels are covered — no peeking) |
| `R` | Restart the scene |
| `M` | Mute / unmute sound |

## Scenes

1. **Lantern Row** — 8 market stalls under the moon, 7 differences, par 2:00.
2. **River of Lights** — a bridge, boats and floating river lanterns, par 2:30.
3. **Temple Garden** — pagoda, pines and stone lanterns, par 3:00.
4. **Kite Hill Fair** — kites over a hillside fairground, par 3:15.
5. **Harbor of Boats** — boats, a tower and lanterns on the water, par 3:40.
6. **Moon Gate Court** — twin pagodas and the last courtyard, par 4:05.

Each scene hides 7 differences, 42 in total. Differences come in six kinds —
removed, added, recoloured, moved, resized and relabelled — and get subtler
scene by scene as par times rise, but never unfair: every target has a
generous hit radius, so this is a game of looking, not pixel-hunting.

## Run it locally

Requires Node 22.18+ (for the local server and the entry point; the game itself
is plain static files).

```sh
node serve.ts        # then open http://localhost:8080
```

To produce the submission bundle exactly as the grader sees it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# copies game/ + screenshots/ to out/ and writes out/dossier.json
```

Regenerate the screenshots (headless Chrome, 1280×800 JPEG):

```sh
node tools/shots.mjs
```

Run the unit tests for the pure game logic:

```sh
node --test tests/logic.test.mjs
```

## Tech notes

- **Zero dependencies, zero network requests.** `game/index.html` plus four ES
  modules; everything renders offline.
- **Procedural Canvas 2D art.** Both panels share one painter
  (`game/src/render.js`); the altered panel is the same scene data
  (`game/src/scenes.js`) with a list of difference operations applied, so the
  two pictures can never drift apart by accident. Drawing is deterministic —
  seeded by element id, no `Math.random` at draw time — with gentle ambient
  animation (flickering lanterns, drifting clouds) that never moves a target.
- **Pure logic, unit-tested.** Difference application, hit testing, scoring,
  streaks, hints and star ratings live in `game/src/logic.js` and are covered
  by `tests/logic.test.mjs`.
- **Synthesized sound.** Chimes, thuds and fanfares are WebAudio oscillators —
  no audio files.
- **Screenshot modes.** `?shot=play|title|late|win` freeze the game in
  deterministic states (cover shot: scene 1 with 3 found, 4 left) so
  `tools/shots.mjs` can capture real renders reproducibly.

## License

MIT — see [LICENSE](LICENSE). All art, names and sounds are original.
