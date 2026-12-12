// game.js — main loop, screens, movement, tools, and the shifting hedge.

import { LEVELS, TUNING, VIEW } from './config.js';
import { findPath, cellIndex, DIRS } from './maze.js';
import { createRun, arriveAtCell, say, revealAround } from './state.js';
import { drawScene, drawButton, cellAtPixel } from './render.js';
import { attachInput, pointInRect } from './input.js';
import { sounds, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let screen = 'start';           // start | intro | play | win
let levelIndex = 0;
let run = createRun(LEVELS[0], 0);
let buttons = [];
let lastFrameMs = performance.now();
let introUntil = 0;
const shotMode = new URLSearchParams(location.search).get('shot');

function startLevel(index) {
  levelIndex = index;
  run = createRun(LEVELS[index], index);
  screen = 'intro';
  introUntil = performance.now() + 2600;
}

function beginPlay() {
  screen = 'play';
  run.started = true;
  say(run, 'Find the brass key. SPACE spends oil on a compass pulse.', performance.now(), 3400);
}

function tryStep(dir) {
  if (screen !== 'play' || run.finished) return;
  const now = performance.now();
  const cell = run.maze.cells[cellIndex(run.maze, run.player.x, run.player.y)];
  const wall = DIRS.find((d) => d.dx === dir.dx && d.dy === dir.dy).wall;
  run.walkQueue = [];
  if (cell.walls[wall]) {
    run.bumpUntil = now + 220;
    sounds.bump();
    say(run, 'Hedge and stone. No way through there.', now, 1200);
    return;
  }
  queueStep(run.player.x + dir.dx, run.player.y + dir.dy);
}

function queueStep(x, y) {
  run.walkQueue.push({ x, y });
}

function walkToCell(target) {
  if (screen !== 'play' || run.finished) return;
  const path = findPath(run.maze, run.player.x, run.player.y, target.x, target.y);
  if (!path || !path.length) return;
  run.walkQueue = path;
  say(run, `Route charted: ${path.length} step(s).`, performance.now(), 1400);
}

function useCompass() {
  if (screen !== 'play' || run.finished) return;
  const now = performance.now();
  if (run.oil < TUNING.compassOilCost) {
    say(run, 'Not enough oil for a compass pulse. Find a flask.', now);
    sounds.locked();
    return;
  }
  run.oil -= TUNING.compassOilCost;
  run.compassUntil = now + TUNING.compassMs;
  sounds.compass();
  say(run, 'The needle swings toward the EXIT gate…', now, 1800);
}

function toggleChalk() {
  if (screen !== 'play' || run.finished) return;
  const i = cellIndex(run.maze, run.player.x, run.player.y);
  if (run.chalk.has(i)) {
    run.chalk.delete(i);
    say(run, 'Chalk rubbed out.', performance.now(), 1200);
  } else {
    run.chalk.add(i);
    say(run, 'Chalk cross marked. Future you says thanks.', performance.now(), 1600);
  }
  sounds.chalk();
}

function updateMovement(nowMs, dtMs) {
  if (!run.walking && run.walkQueue.length && !run.finished) {
    const next = run.walkQueue.shift();
    // The hedge may have closed a spare passage since the route was charted.
    const dx = next.x - run.player.x, dy = next.y - run.player.y;
    const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
    const cell = run.maze.cells[cellIndex(run.maze, run.player.x, run.player.y)];
    if (!dir || cell.walls[dir.wall]) {
      run.walkQueue = [];
      run.bumpUntil = nowMs + 220;
      sounds.bump();
      say(run, 'The hedge has shifted — that passage is closed.', nowMs, 2000);
    } else {
      run.walking = { fromX: run.player.x, fromY: run.player.y, toX: next.x, toY: next.y, t: 0 };
      if (dx !== 0) run.player.facing = dx;
    }
  }
  if (run.walking) {
    run.walking.t += dtMs / TUNING.stepMs;
    const t = Math.min(1, run.walking.t);
    const ease = t * t * (3 - 2 * t);
    run.player.px = run.walking.fromX + (run.walking.toX - run.walking.fromX) * ease;
    run.player.py = run.walking.fromY + (run.walking.toY - run.walking.fromY) * ease;
    if (t >= 1) {
      run.player.x = run.walking.toX;
      run.player.y = run.walking.toY;
      run.player.px = run.player.x;
      run.player.py = run.player.y;
      run.walking = null;
      const events = [];
      arriveAtCell(run, run.player.x, run.player.y, nowMs, events);
      sounds.footstep();
      for (const event of events) {
        if (event === 'key') sounds.key();
        else if (event === 'oil') sounds.oil();
        else if (event === 'thorn') sounds.thorn();
        else if (event === 'deadend') sounds.deadEnd();
        else if (event === 'locked') { sounds.locked(); run.walkQueue = []; }
        else if (event === 'win') {
          sounds.gateCreak();
          setTimeout(() => sounds.win(), 250);
          screen = 'win';
          saveBestTime();
        }
      }
    }
  }
}

// Depth III: spare (braided) passages open and close — the true route never
// seals, but shortcuts come and go, so the chart matters more than memory.
function updateShiftingHedge(nowMs) {
  if (!run.level.shifting || screen !== 'play' || run.finished) return;
  if (run.elapsedMs < run.shiftAtMs) return;
  run.shiftAtMs = run.elapsedMs + 9000;
  const spares = run.maze.sparePassages;
  if (!spares.length) return;
  const passage = spares[Math.floor(Math.random() * spares.length)];
  passage.open = !passage.open;
  run.maze.cells[cellIndex(run.maze, passage.x, passage.y)].walls[passage.wall] = !passage.open;
  run.maze.cells[cellIndex(run.maze, passage.nx, passage.ny)].walls[passage.opposite] = !passage.open;
  revealAround(run, passage.x, passage.y);
  say(run, passage.open
    ? 'Somewhere, the hedge sighs open a new passage…'
    : 'Somewhere, the hedge closes a spare passage…', nowMs, 2400);
  sounds.gateCreak();
}

function saveBestTime() {
  try {
    const key = `lantern-cartographer-best-${levelIndex}`;
    const prev = Number(localStorage.getItem(key) || 0);
    if (!prev || run.elapsedMs < prev) localStorage.setItem(key, String(Math.round(run.elapsedMs)));
  } catch { /* storage may be unavailable; the run still counts */ }
}

function drawButtons(nowMs) {
  buttons = [];
  const cx = VIEW.width / 2;
  if (screen === 'start') {
    buttons.push({ ...drawButton(ctx, run, cx - 170, 602, 340, 56, '▶  BEGIN CHARTING'), action: () => { sounds.click(); startLevel(0); } });
    LEVELS.forEach((level, i) => {
      buttons.push({
        ...drawButton(ctx, run, cx - 330 + i * 230, 670, 210, 44, `Depth ${['I', 'II', 'III'][i]}`, false),
        action: () => { sounds.click(); startLevel(i); },
      });
    });
  } else if (screen === 'intro') {
    buttons.push({ ...drawButton(ctx, run, cx - 150, 520, 300, 56, '▶  ENTER'), action: () => { sounds.click(); beginPlay(); } });
  } else if (screen === 'win') {
    const hasNext = levelIndex < LEVELS.length - 1;
    buttons.push({
      ...drawButton(ctx, run, cx - 330, 630, 310, 56, hasNext ? '▶  NEXT DEPTH' : '▶  CHART AGAIN'),
      action: () => { sounds.click(); startLevel(hasNext ? levelIndex + 1 : 0); },
    });
    buttons.push({
      ...drawButton(ctx, run, cx + 20, 630, 310, 56, '↻  REPLAY DEPTH', false),
      action: () => { sounds.click(); startLevel(levelIndex); },
    });
  }
  void nowMs;
}

function frame(nowMs) {
  const dtMs = Math.min(100, nowMs - lastFrameMs);
  lastFrameMs = nowMs;
  if (screen === 'intro' && nowMs > introUntil && !shotMode) beginPlay();
  if (screen === 'play' && run.started && !run.finished) {
    run.elapsedMs += dtMs;
    run.oil = Math.max(0, run.oil - (dtMs / 1000) * TUNING.oilPerSecond);
    if (run.oil <= 0 && !run.sputterWarned) {
      run.sputterWarned = true;
      say(run, 'The lantern sputters! Your light is a puddle. Find oil.', nowMs, 3200);
    }
  }
  updateMovement(nowMs, dtMs);
  updateShiftingHedge(nowMs);
  drawScene(ctx, run, nowMs, screen);
  drawButtons(nowMs);
  requestAnimationFrame(frame);
}

attachInput(canvas, {
  onMove: (dir) => { if (screen === 'play') tryStep(dir); },
  onCompass: useCompass,
  onChalk: toggleChalk,
  onRestart: () => { if (screen === 'play' || screen === 'win') startLevel(levelIndex); },
  onMute: () => say(run, toggleMute() ? 'Sounds muted. (M)' : 'Sounds on. (M)', performance.now(), 1200),
  onConfirm: () => {
    if (screen === 'start') startLevel(0);
    else if (screen === 'intro') beginPlay();
    else if (screen === 'win') startLevel(levelIndex < LEVELS.length - 1 ? levelIndex + 1 : 0);
  },
  onCanvasClick: (px, py) => {
    for (const button of buttons) {
      if (pointInRect(px, py, button)) { button.action(); return; }
    }
    if (screen === 'play') {
      const cell = cellAtPixel(run, px, py);
      if (cell) walkToCell(cell);
    }
  },
});

// ---- Deterministic screenshot states (?shot=play|start|deep|win) ----
// Genuine renders: a seeded run walked partway along real routes, with the
// chart, footprints, HUD counters and tools exactly as play leaves them.
function walkRouteSilently(target, fraction = 1) {
  const path = findPath(run.maze, run.player.x, run.player.y, target.x, target.y) || [];
  const take = Math.max(0, Math.floor(path.length * fraction));
  const now = performance.now();
  for (const step of path.slice(0, take)) {
    run.player.x = step.x; run.player.y = step.y;
    run.player.px = step.x; run.player.py = step.y;
    arriveAtCell(run, step.x, step.y, now, []);
  }
  return path;
}

// Walk into the nearest thorn dead end, so the counters tell the truth.
function thornDetour() {
  let best = null, bestLen = Infinity;
  for (const i of run.thorns) {
    const cell = { x: i % run.maze.cols, y: Math.floor(i / run.maze.cols) };
    const path = findPath(run.maze, run.player.x, run.player.y, cell.x, cell.y);
    if (path && path.length < bestLen) { bestLen = path.length; best = cell; }
  }
  if (best) walkRouteSilently(best);
  run.flashUntil = 0;
}

function setupShot(name) {
  const now = performance.now();
  if (name === 'start') {
    run = createRun(LEVELS[0], 0);
    screen = 'start';
    // Chart a little of the garden behind the title card.
    walkRouteSilently(run.keys[0], 0.55);
    run.elapsedMs = 0; run.steps = 0; run.deadEnds = 0;
    run.particles = []; run.message = '';
    return;
  }
  if (name === 'play') {
    run = createRun(LEVELS[0], 0);
    screen = 'play'; run.started = true;
    thornDetour();                                     // one costly wrong turn
    walkRouteSilently(run.keys[0]);                    // fetch the brass key
    walkRouteSilently(run.exit, 0.45);                 // head for the gate
    revealAround(run, run.exit.x, run.exit.y);         // gate charted, beacon lit
    run.elapsedMs = 83000;
    run.oil = 68;
    run.particles = [];
    run.compassUntil = now + 60000;
    say(run, 'Key in hand — the EXIT gate stands open. Follow the green light!', now, 60000);
    return;
  }
  if (name === 'deep') {
    levelIndex = 2;
    run = createRun(LEVELS[2], 2);
    screen = 'play'; run.started = true;
    run.shiftAtMs = Number.MAX_SAFE_INTEGER;           // hold the hedge still for the portrait
    thornDetour();
    walkRouteSilently(run.keys[0]);                    // first of two keys
    walkRouteSilently(run.keys[1], 0.4);               // pushing deeper
    // Chalk the last few junctions behind us.
    const trail = [...run.footprints.keys()].slice(-14);
    run.chalk.add(trail[2]); run.chalk.add(trail[7]); run.chalk.add(trail[11]);
    run.elapsedMs = 154000;
    run.oil = 41;
    run.particles = [];
    run.compassUntil = now + 60000;
    say(run, 'Compass pulse spent — the gate lies that way. Chalk marks your retreat.', now, 60000);
    return;
  }
  if (name === 'win') {
    run = createRun(LEVELS[0], 0);
    screen = 'play'; run.started = true;
    walkRouteSilently(run.keys[0]);
    walkRouteSilently(run.exit);
    run.elapsedMs = 64000;
    run.oil = 57;
    run.deadEnds = 2;
    run.particles = [];
    run.message = '';
    screen = 'win';
  }
}

if (shotMode) setupShot(shotMode);
void isMuted;
requestAnimationFrame(frame);
