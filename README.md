# The Lantern Cartographer

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/moraclem/best-maze-game-20261212-1200-makefun/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/moraclem/best-maze-game-20261212-1200-makefun/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)

A maze game about charting what you cannot yet see. You are a mapmaker with a
lantern, exploring three labyrinths at dusk. The maze is dim until your light
has been there — and your chart, drawn on parchment at the side of the screen,
fills in as you walk. Find the brass keys, mark the dead ends in chalk, mind
your lantern oil, and reach the glowing EXIT gate.

## How it plays

- **The chart fills as you go.** Explored corridors stay lit on the board and
  are inked onto the minimap, with your position, discovered keys, chalk marks
  and the EXIT gate marked once found.
- **The gate is locked.** Each depth hides brass keys in far dead ends; the
  EXIT gate only opens when you hold them all. Its green beacon is always the
  brightest thing on the board.
- **Every run is timed and counted.** The HUD shows TIME, STEPS, DEAD ENDS,
  CHARTED %, keys held and lantern oil. The finish screen scores the run and
  awards up to three stars against the depth's par time.
- **Wrong turns cost.** Oil drains as you walk and with time; thorn mire in
  some dead ends drinks 8 oil at a bite; dead ends and steps both cut your
  score. Oil flasks tucked just off the true route refill the lantern and
  widen its light.
- **Tools change the route.** SPACE spends 6 oil on a compass pulse that
  points at the gate; C chalk-marks a junction or dead end (on the board and
  the chart) so future-you doesn't repeat the mistake.

## The three depths

1. **The Dusk Garden** (17×13, teal and gold) — one brass key; learn the
   lantern, the chart and the chalk.
2. **The Flooded Crypt** (21×15, slate and amber) — two keys, thorn mire in
   the dead ends, and a shorter light.
3. **The Shifting Hedge** (25×17, plum and mint) — two keys, the smallest
   lantern, and spare passages that open and close as the hedge breathes, so
   the chart matters more than memory.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | walk the corridors |
| Click a corridor | chart a route there and walk it |
| SPACE | compass pulse toward the gate (6 oil) |
| C | chalk-mark this spot / rub it out |
| R | restart this depth |
| M | mute |
| Enter | confirm (start / next depth) |

Movement is smooth cell-to-cell and answers instantly; bumping a hedge thuds.
All sounds — footsteps, key chime, thorn sting, gate creak, win fanfare — are
synthesised with WebAudio. There are no audio or image assets and no network
references anywhere in the game.

## Run it

Serve the `game/` folder with any static server and open it in a desktop
browser, for example:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

Deterministic portrait states used for the screenshots live at
`?shot=play`, `?shot=start`, `?shot=deep` and `?shot=win` — genuine renders
of seeded runs walked partway along real routes.

## Files

- `game/index.html` — page shell and canvas.
- `game/style.css` — page layout around the canvas.
- `game/src/config.js` — levels, palettes and tuning.
- `game/src/maze.js` — seeded maze generation, feature placement, pathfinding.
- `game/src/state.js` — one run: player, oil, timer, steps, score, stars.
- `game/src/audio.js` — every sound, synthesised with WebAudio.
- `game/src/input.js` — keyboard and mouse as plain game intents.
- `game/src/render.js` — all canvas drawing: maze, lantern, chart, HUD, screens.
- `game/src/game.js` — main loop, screens, movement, tools, shifting hedge.
- `main.ts` — hand-in: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via `buildDossier` from
  `vendor/makefun-game.ts`.
- `screenshots/` — four real renders: mid-game cover, title, Depth III, finish.
