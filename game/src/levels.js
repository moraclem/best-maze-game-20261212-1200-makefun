// Level building: a seeded maze carver plus feature placement. Every vault is
// guaranteed solvable (the carver spans all cells), then braided with a few
// loops so a rolling ball has route choices instead of one forced corridor.
// Gears hide in far dead ends, portals pair distant wings, sentries patrol the
// longest straight rails, and turnstiles guard junctions.

import { BOARD } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function carveMaze(cols, rows, rand) {
  const wall = Array.from({ length: rows }, () => new Array(cols).fill(true));
  const stack = [[1, 1]];
  wall[1][1] = false;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [cx + dx * 2, cy + dy * 2, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && wall[ny][nx]);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[Math.floor(rand() * options.length)];
    wall[cy + dy][cx + dx] = false;
    wall[ny][nx] = false;
    stack.push([nx, ny]);
  }
  return wall;
}

function braidLoops(wall, cols, rows, amount, rand) {
  // Knock out some interior walls that join two corridors: loops reward a
  // player who learns the vault and punish nobody with a single-file maze.
  const candidates = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (!wall[y][x]) continue;
    const horiz = !wall[y][x - 1] && !wall[y][x + 1] && wall[y - 1][x] && wall[y + 1][x];
    const vert = !wall[y - 1][x] && !wall[y + 1][x] && wall[y][x - 1] && wall[y][x + 1];
    if (horiz || vert) candidates.push([x, y]);
  }
  shuffle(candidates, rand);
  const knock = Math.floor(candidates.length * amount);
  for (let i = 0; i < knock; i++) wall[candidates[i][1]][candidates[i][0]] = false;
}

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function bfsDistances(wall, cols, rows, sx, sy) {
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (wall[ny][nx] || dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

export function bfsPath(wall, cols, rows, sx, sy, tx, ty) {
  const prev = new Map();
  const queue = [[sx, sy]];
  prev.set(`${sx},${sy}`, null);
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (wall[ny][nx] || prev.has(key)) continue;
      prev.set(key, [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(`${tx},${ty}`)) return [];
  const path = [];
  let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(`${cur[0]},${cur[1]}`); }
  return path.reverse();
}

function openNeighbours(wall, cols, rows, x, y) {
  return DIRS.filter(([dx, dy]) => {
    const nx = x + dx, ny = y + dy;
    return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !wall[ny][nx];
  }).length;
}

function straightRuns(wall, cols, rows) {
  // Long clear corridors make honest sentry rails: you can see the orb coming
  // and time your roll past it.
  const runs = [];
  for (let y = 1; y < rows - 1; y++) {
    let start = -1;
    for (let x = 1; x <= cols - 1; x++) {
      const open = x < cols - 1 && !wall[y][x];
      if (open && start === -1) start = x;
      if (!open && start !== -1) {
        if (x - start >= 5) runs.push({ x1: start, y1: y, x2: x - 1, y2: y });
        start = -1;
      }
    }
  }
  for (let x = 1; x < cols - 1; x++) {
    let start = -1;
    for (let y = 1; y <= rows - 1; y++) {
      const open = y < rows - 1 && !wall[y][x];
      if (open && start === -1) start = y;
      if (!open && start !== -1) {
        if (y - start >= 5) runs.push({ x1: x, y1: start, x2: x, y2: y - 1 });
        start = -1;
      }
    }
  }
  return runs.sort((a, b) =>
    (Math.abs(b.x2 - b.x1) + Math.abs(b.y2 - b.y1)) -
    (Math.abs(a.x2 - a.x1) + Math.abs(a.y2 - a.y1)));
}

export function buildLevel(plan, seed) {
  const rand = mulberry32(seed);
  const { cols, rows } = plan;
  const wall = carveMaze(cols, rows, rand);
  braidLoops(wall, cols, rows, plan.braid, rand);

  const start = { x: 1, y: 1 };
  const dist = bfsDistances(wall, cols, rows, start.x, start.y);
  const floors = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (!wall[y][x]) floors.push({ x, y, d: dist[y][x] });
  }
  const farthest = [...floors].sort((a, b) => b.d - a.d)[0];
  const exit = { x: farthest.x, y: farthest.y };

  const used = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const claim = (cell) => { used.add(`${cell.x},${cell.y}`); return cell; };
  const free = (cell) => !used.has(`${cell.x},${cell.y}`);

  // Gears: far dead ends first, so collecting them means exploring spurs.
  const deadEnds = floors
    .filter((c) => free(c) && openNeighbours(wall, cols, rows, c.x, c.y) === 1 && c.d > 6)
    .sort((a, b) => b.d - a.d);
  const gears = [];
  for (const cell of deadEnds) {
    if (gears.length >= plan.gears) break;
    if (gears.some((g) => Math.abs(g.x - cell.x) + Math.abs(g.y - cell.y) < 6)) continue;
    gears.push(claim({ x: cell.x, y: cell.y, taken: false, spin: rand() * 6.28 }));
  }
  while (gears.length < plan.gears) {
    const cell = floors[Math.floor(rand() * floors.length)];
    if (free(cell) && cell.d > 8) gears.push(claim({ x: cell.x, y: cell.y, taken: false, spin: 0 }));
  }

  // Portals: one pair joining two distant wings; a shortcut if you dare.
  const portalSpots = floors.filter((c) => free(c) && c.d > 7);
  shuffle(portalSpots, rand);
  let portalA = portalSpots[0], portalB = portalSpots[portalSpots.length - 1];
  let bestGap = -1;
  for (const a of portalSpots.slice(0, 24)) for (const b of portalSpots.slice(0, 24)) {
    const gap = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (gap > bestGap) { bestGap = gap; portalA = a; portalB = b; }
  }
  const portals = [
    { ...claim({ x: portalA.x, y: portalA.y }), pair: 1, hue: 'A' },
    { ...claim({ x: portalB.x, y: portalB.y }), pair: 0, hue: 'B' },
  ];

  // Checkpoints along the long road to the exit.
  const road = bfsPath(wall, cols, rows, start.x, start.y, exit.x, exit.y);
  const checkpoints = [];
  for (let i = 1; i <= plan.checkpoints; i++) {
    const at = road[Math.floor((road.length * i) / (plan.checkpoints + 1))];
    if (at && free({ x: at[0], y: at[1] })) {
      checkpoints.push(claim({ x: at[0], y: at[1], lit: false }));
    }
  }

  const scatter = (count, minDist) => {
    const spots = shuffle(floors.filter((c) => free(c) && c.d >= minDist), rand);
    const picked = [];
    for (const cell of spots) {
      if (picked.length >= count) break;
      if (picked.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 4)) continue;
      picked.push(claim({ x: cell.x, y: cell.y }));
    }
    return picked;
  };
  // Pits never sit on the main road: they punish greedy shortcuts, they do
  // not block the only way through.
  const roadSet = new Set(road.map(([x, y]) => `${x},${y}`));
  const pitSpots = shuffle(floors.filter((c) =>
    free(c) && c.d >= 9 && !roadSet.has(`${c.x},${c.y}`)), rand);
  const pits = [];
  for (const cell of pitSpots) {
    if (pits.length >= plan.pits) break;
    if (pits.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 4)) continue;
    pits.push(claim({ x: cell.x, y: cell.y }));
  }
  const brakes = scatter(plan.brakes, 6);
  // A boost strip only ever flings the ball down open corridor, never into a
  // wall it cannot escape.
  const boosts = scatter(plan.boosts, 6).map((cell) => {
    const openDirs = DIRS.filter(([dx, dy]) => {
      const nx = cell.x + dx, ny = cell.y + dy;
      const mx = cell.x + dx * 2, my = cell.y + dy * 2;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && !wall[ny][nx] &&
        mx >= 0 && my >= 0 && mx < cols && my < rows && !wall[my][mx];
    });
    const dir = openDirs.length ? openDirs[Math.floor(rand() * openDirs.length)] : [1, 0];
    return { ...cell, dir };
  });

  // Turnstiles on junctions: a rotating bar that opens and closes a crossing.
  const junctions = shuffle(floors.filter((c) =>
    free(c) && c.d > 8 && openNeighbours(wall, cols, rows, c.x, c.y) >= 3), rand);
  const turnstiles = [];
  for (const cell of junctions) {
    if (turnstiles.length >= plan.turnstiles) break;
    if (turnstiles.some((t) => Math.abs(t.x - cell.x) + Math.abs(t.y - cell.y) < 7)) continue;
    turnstiles.push(claim({
      x: cell.x, y: cell.y, angle: rand() * Math.PI,
      period: 3.4 + rand() * 1.6, dir: rand() < 0.5 ? 1 : -1,
    }));
  }

  // Sentries on the longest rails, spaced apart.
  const runs = straightRuns(wall, cols, rows);
  const sentries = [];
  for (const run of runs) {
    if (sentries.length >= plan.sentries) break;
    const midX = (run.x1 + run.x2) / 2, midY = (run.y1 + run.y2) / 2;
    if (Math.abs(midX - start.x) + Math.abs(midY - start.y) < 7) continue;
    if (sentries.some((s) => Math.abs(s.x1 - run.x1) + Math.abs(s.y1 - run.y1) < 6)) continue;
    sentries.push({
      x1: run.x1, y1: run.y1, x2: run.x2, y2: run.y2,
      t: rand(), dir: 1, speed: 0.16 + rand() * 0.1 + plan.sentries * 0.012,
    });
  }

  const cell = Math.floor(Math.min(BOARD.width / cols, BOARD.height / rows));
  const originX = BOARD.x + Math.floor((BOARD.width - cell * cols) / 2);
  const originY = BOARD.y + Math.floor((BOARD.height - cell * rows) / 2);

  return {
    plan, cols, rows, wall, start, exit, gears, portals, checkpoints,
    pits, brakes, boosts, turnstiles, sentries, cell, originX, originY,
    floorCount: floors.length, road,
  };
}

export function cellCenter(level, cx, cy) {
  return {
    x: level.originX + (cx + 0.5) * level.cell,
    y: level.originY + (cy + 0.5) * level.cell,
  };
}

export function cellAt(level, px, py) {
  return {
    x: Math.floor((px - level.originX) / level.cell),
    y: Math.floor((py - level.originY) / level.cell),
  };
}
