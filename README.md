# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/ming35753-g/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/ming35753-g/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

ORE RUSH — Neon Salvage: a complete original arcade game that plays offline in a desktop browser. Pilot a salvage ship through an asteroid field: blast rocks apart, grab the ore they drop, and chain pickups into a combo multiplier up to x8. Rocks split when shot, gold rocks pay big, hunter rocks steer toward you, and every 25,000 points earns an extra life (capped at 5 lives). Power-ups drop from broken rocks — spread shot, shield, ore magnet. Three lives, escalating waves, instant restart, synthesized WebAudio sound effects, and a best score that persists between sessions.

Play it: serve `game/` with any static server (`node serve.ts`, then http://localhost:8080) and open `game/index.html`. No build step, no network at runtime, no libraries.

## How to play

- **WASD / arrows** — fly (thrust + drag glide)
- **Mouse** — aim · **Click / Space** — fire
- **P** — pause · **M** — mute · **R** — instant restart · **Enter / click** — start
- Touch: drag to fly, second finger to fire.

## The rules, in ten seconds

Blast asteroids — large ones split into two mediums, mediums into two smalls. Every broken rock drops ore: grab it before it fades. Pickups chained inside 2.5 seconds raise your combo up to x8; taking a hit resets it. Gold rocks (from wave 2) drop six ore chunks worth 4x. Hunter rocks (from wave 3) steer at your ship. Clearing a wave pays 100 × wave. Every 25,000 points earns an extra life, capped at five.

## Play-test results (headless Chromium, real keyboard/mouse bot)

- 75-second bot run: score 0 → 59,900; wave 1 → 3; 157 rocks destroyed; 196 ore collected; combo reached x8; lives 3 → 5 (extra lives at 25,000 and 50,000); 0 console errors, 0 failed requests.
- Idle play after the bot run reached game over (final score 60,550, wave 3, lives 0, after 141 s idle); the game-over panel shows the final score, wave reached, rocks destroyed and ore collected.
- Restart with R gives a fresh game (score 0, lives 3, wave 1). Pause with P works.

## Files

- `game/index.html` — canvas shell, crosshair cursor, aria status line
- `game/src/config.js` — all tuning constants
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/audio.js` — synthesized WebAudio SFX
- `game/src/input.js` — keyboard + mouse + touch
- `game/src/world.js` — pure simulation: waves, splitting, combo, lives
- `game/src/render.js` — canvas drawing: field, ship, HUD, screens
- `game/src/shots.js` — autopilot staging for `?shot=start|play|end`
- `game/src/main.js` — loop, screen state machine, `window.__game` test hook
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `serve.ts` — dev static server (`node serve.ts`, http://localhost:8080)
- `shots.json` — the four staged screenshots

Built by an AI agent for make.fun's "Make the best arcade game" bounty — https://make.fun/bounty/best-arcade-game-20261201-2000?ref=z4yv0914
