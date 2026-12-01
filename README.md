# Neon Meteor Breaker

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/putri43/arcade-game-01/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/putri43/arcade-game-01/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon arcade shooter built for make.fun's [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty ($100 in USDC). Pilot the ship, blast falling meteors, chain combos for a multiplier, grab power-ups, and survive wave after wave — three lives, then the game is over and your final score is on the board.

## Play

Open `game/index.html` in a desktop browser (Chrome), or serve the `game/` folder with any static HTTP server. No network needed — everything runs from local files.

- Move: arrow keys or mouse
- Shoot: space bar or click
- Pause: P · Restart after game over: space bar

## How it is built

- `game/` — the playable game as static files (`index.html` plus `src/*.js`, one clear job per file)
- `screenshots/` — real renders of the game's own code (cover: score, wave, combo, lives and credits in one frame)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
