# NEON VAULT: Maze Heist

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/moraclem/best-maze-game-20261212-1200-makefun/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/moraclem/best-maze-game-20261212-1200-makefun/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A neon cyber-vault maze heist in the browser: twelve seeded vaults of glowing
cyan walls, magenta laser grids, coloured keycard doors, patrolling sentry
drones, loot gems and portal shortcuts — all guarding one gold EXIT door.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network, no dependencies.

- **Move:** arrow keys or WASD. **Mouse:** click any corridor tile to pathfind there.
- **Keycards:** steal a coloured keycard to open its matching locked door. The
  keycard always hides off the direct route, so the detour is the game.
- **Lasers:** magenta grids blink on a timer — cross while dark, or the alarm jumps.
- **Sentries:** red camera drones patrol corridors. Touch one and you are dumped
  back at the entrance with time added.
- **Loot:** gems in dead ends are optional score (+250 each).
- **Portals:** violet rings in the deep vaults fold the maze in half.
- **Map:** the MAP panel inks in as you explore; keycards and the EXIT appear once charted.
- **Win:** reach the gold EXIT. The run is timed and step-counted; fast, quiet
  and rich earns three stars and unlocks the next vault.
- **Keys:** P pause, R restart, H help, M mute.

## Structure

- `game/index.html` + `game/style.css` — page shell
- `game/src/vault-levels.js` — the twelve vault definitions
- `game/src/maze-generator.js` — seeded mazes, doors, keycards, loot, lasers, sentries, portals
- `game/src/game-state.js` — run state, scoring, progress
- `game/src/player-movement.js` — thief movement, doors, pickups, portals, EXIT
- `game/src/sentry-patrols.js`, `game/src/laser-grids.js` — hazards
- `game/src/minimap-chart.js` — the exploring MAP panel
- `game/src/render-vault.js` — drawing the vault
- `game/src/hud.js` — HUD, vault menu, finish/help/pause screens
- `game/src/input.js`, `game/src/audio-bleeps.js` — controls and WebAudio bleeps
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

MIT licensed. An original game: own idea, art, sounds and names.
Screenshot demo states live at `?demo=cover`, `?demo=portal`, `?demo=menu` and `?demo=finish`.
