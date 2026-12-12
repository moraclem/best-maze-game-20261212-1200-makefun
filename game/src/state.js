// state.js — one run of one depth: player, lantern oil, timer, steps, score.

import { TUNING } from './config.js';
import { generateMaze, placeFeatures, cellIndex, isDeadEnd } from './maze.js';

export function createRun(level, levelIndex) {
  const maze = generateMaze(level);
  const features = placeFeatures(maze, level);
  const run = {
    level, levelIndex, maze,
    start: features.start, exit: features.exit,
    keys: features.keys, thorns: features.thorns, oilFlasks: features.oilFlasks,
    solutionLength: features.solutionLength,
    player: { x: features.start.x, y: features.start.y, px: features.start.x, py: features.start.y, facing: 1 },
    walkQueue: [], walking: null,
    explored: new Set(), footprints: new Map(), chalk: new Set(),
    visitedDeadEnds: new Set(), sprungThorns: new Set(),
    keysHeld: 0, steps: 0, deadEnds: 0,
    oil: 100, elapsedMs: 0, started: false, finished: false,
    compassUntil: 0, message: '', messageUntil: 0, flashUntil: 0, bumpUntil: 0,
    shiftAtMs: 9000, particles: [],
  };
  revealAround(run, run.player.x, run.player.y);
  return run;
}

// The chart fills as you go: lantern light reveals nearby cells for good.
export function revealAround(run, cx, cy) {
  const radius = lanternRadius(run);
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius) run.explored.add(cellIndex(run.maze, x, y));
    }
  }
}

export function lanternRadius(run) {
  // A full lantern sees far; a sputtering one barely past your boots.
  const oilFactor = 0.45 + 0.55 * Math.min(1, run.oil / 55);
  return run.level.lantern * oilFactor;
}

export function say(run, text, nowMs, holdMs = 2600) {
  run.message = text;
  run.messageUntil = nowMs + holdMs;
}

// Arriving on a cell: footprints, pickups, thorn mire, dead-end accounting.
export function arriveAtCell(run, x, y, nowMs, events) {
  run.steps++;
  run.oil = Math.max(0, run.oil - TUNING.oilPerStep);
  const i = cellIndex(run.maze, x, y);
  run.footprints.set(i, (run.footprints.get(i) || 0) + 1);
  revealAround(run, x, y);

  for (const key of run.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      run.keysHeld++;
      events.push('key');
      say(run, run.keysHeld >= run.keys.length
        ? 'The last brass key! The gate lock turns somewhere ahead.'
        : `Brass key ${run.keysHeld} of ${run.keys.length}. One lock still holds.`, nowMs);
      burst(run, x, y, '#ffd166', 26);
    }
  }
  for (const flask of run.oilFlasks) {
    if (!flask.taken && flask.x === x && flask.y === y) {
      flask.taken = true;
      run.oil = Math.min(100, run.oil + TUNING.oilPickup);
      events.push('oil');
      say(run, 'Lantern oil! Your light widens again.', nowMs);
      burst(run, x, y, '#ffb347', 18);
    }
  }
  if (run.thorns.has(i) && !run.sprungThorns.has(i)) {
    run.sprungThorns.add(i);
    run.oil = Math.max(0, run.oil - TUNING.thornOilCost);
    run.flashUntil = nowMs + 320;
    events.push('thorn');
    say(run, `Thorn mire! It drinks ${TUNING.thornOilCost} oil. Chalk it and back out.`, nowMs);
    burst(run, x, y, '#ff7a6b', 16);
  }
  const isSpecial = (x === run.start.x && y === run.start.y) ||
    (x === run.exit.x && y === run.exit.y) ||
    run.keys.some((k) => k.x === x && k.y === y);
  if (!isSpecial && isDeadEnd(run.maze, x, y) && !run.visitedDeadEnds.has(i)) {
    run.visitedDeadEnds.add(i);
    run.deadEnds++;
    events.push('deadend');
    if (!run.thorns.has(i)) say(run, 'A dead end. It costs steps, oil, and pride.', nowMs, 1800);
  }
  if (x === run.exit.x && y === run.exit.y) {
    if (run.keysHeld >= run.keys.length) {
      run.finished = true;
      events.push('win');
      burst(run, x, y, '#7dff9a', 60);
    } else {
      events.push('locked');
      say(run, `Locked fast. The gate wants ${run.keys.length - run.keysHeld} more brass key(s).`, nowMs);
    }
  }
}

export function burst(run, x, y, colour, count) {
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2 + Math.random() * 0.5;
    const speed = 0.6 + Math.random() * 1.8;
    run.particles.push({
      x: x + 0.5, y: y + 0.5,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
      born: performance.now(), life: 700 + Math.random() * 600, colour,
    });
  }
}

export function scoreRun(run) {
  const seconds = run.elapsedMs / 1000;
  const raw = TUNING.scoreBase
    - seconds * TUNING.scorePerSecond
    - run.steps * TUNING.scorePerStep
    - run.deadEnds * TUNING.scorePerDeadEnd
    + run.oil * TUNING.scorePerOilLeft;
  return Math.max(250, Math.round(raw));
}

export function starRating(run) {
  const seconds = run.elapsedMs / 1000;
  if (seconds <= run.level.parSeconds && run.deadEnds <= 2) return 3;
  if (seconds <= run.level.parSeconds * 1.7 && run.deadEnds <= 6) return 2;
  return 1;
}

export function formatClock(ms) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function exploredPercent(run) {
  return Math.round((run.explored.size / (run.maze.cols * run.maze.rows)) * 100);
}
