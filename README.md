# TILTVault

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/moraclem/best-maze-game-20261212-1200-makefun/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/moraclem/best-maze-game-20261212-1200-makefun/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)

A gravity maze game. You don't steer the ball — you tilt the whole vault, and
gravity rolls the brass ball through teal corridors toward a coral EXIT door.

## How it plays

- Collect every **gear** hidden in the dead ends to unlock the EXIT, then roll
  through it. The run is timed and counted: TIME, ROLLS (tilt changes),
  RESETS and GEARS sit in the side panel next to a minimap that inks in every
  corridor you roll, with your explored percentage.
- **Tools that change the route:** paired colour portals jump between wings of
  the maze, boost strips fling the ball, brake pads grip it, and rotating
  turnstile bars sweep junctions open and shut on a readable arc timer.
- **Wrong turns cost:** sentry orbs patrol rails and shatter the ball on touch
  (+5s, back to your last checkpoint flag); pits drop you back too (+3s).
- **Three vaults**, harder for a reason: bigger mazes, more gears, more
  sentries and turnstiles, fewer checkpoints. Finish screens award stars
  against par time, with confetti.

## Controls

- Arrow keys / WASD — tilt the vault
- Mouse drag — tilt by dragging
- P / Esc — pause · R — restart · 1/2/3 — pick a vault on the menu

## Run it

Static files, no build step, no network: serve `game/` with any static HTTP
server and open `index.html` in a desktop browser. Sounds are synthesized with
WebAudio; there are no external assets.

Source layout: `game/src/config.js` (palette + tuning), `levels.js` (seeded
maze carver + feature placement), `physics.js` (tilt gravity, bounce,
portals, sentries), `input.js` (keys + drag tilt), `audio.js` (WebAudio
blips), `render.js` (board, HUD, minimap, screens), `main.js` (run state and
the frame loop). `main.ts` hands the game in by copying `game/` and
`screenshots/` to `/output` and writing `dossier.json`.
