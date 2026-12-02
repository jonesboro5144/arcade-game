# LIGHTKEEPER

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/jonesboro5144/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/jonesboro5144/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for make.fun's "Make the best arcade game" bounty ($100 pot, 50 paid places).

You are the keeper of the last lighthouse on a fog-drowned sea. Turn the beam to guide ships home to the harbor and burn the fog wraiths that drift toward your tower. Focus the beam to burn faster — but watch the heat, or the lantern goes dark. Each wave brings more ships and thicker fog; from wave 5, the Fog Mother rises.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Controls: mouse or ← → to aim the beam, hold left mouse / Space to focus, P to pause, M to mute, R to restart, Enter to start. Guide ships home for points — a ship rescued after a long drift in the dark pays double. Burn wraiths, chain rescues into a combo up to ×8, and don't let a wraith reach the tower: you have 3 lanterns.

## How it is built

- `game/index.html` — thin shell, canvas + scripts, no network, no assets: every wave, rock, ship and wraith is drawn on canvas, all sound is synthesized WebAudio.
- `game/src/config.js` — constants: field, speeds, scoring, wave table
- `game/src/input.js` — keyboard + mouse input
- `game/src/audio.js` — synthesized sound effects
- `game/src/beam.js` — beam physics: angle, focus, heat, illumination
- `game/src/entities.js` — ships, wraiths, the Fog Mother, embers, particles
- `game/src/world.js` — wave generation, difficulty ramp, rescue quota, weather
- `game/src/render.js` — drawing: night sea, fog, lighthouse, beam, sprites, screens
- `game/src/hud.js` — HUD, floating score texts, banners
- `game/src/shots.js` — staged screenshots (`?shot=cover|title|boss|end&seed=1`)
- `game/src/main.js` — game loop, state machine, restart
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — 4 staged screenshots, first by name is the cover.

## Run it (grader)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
