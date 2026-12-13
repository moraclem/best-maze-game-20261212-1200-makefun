// Seeded maze generation for the vaults: a carved perfect maze, a few braided
// loops so routes can be re-planned, then keycard doors on the true solution,
// keycards hidden before their doors, loot in dead ends, lasers on tempting
// corridors, sentry patrols and portal pairs in the deep vaults.

import { KEYCARD_COLORS } from './vault-levels.js';

export const DIR = {
  north: { dx: 0, dy: -1, bit: 1, opposite: 4 },
  east: { dx: 1, dy: 0, bit: 2, opposite: 8 },
  south: { dx: 0, dy: 1, bit: 4, opposite: 1 },
  west: { dx: -1, dy: 0, bit: 8, opposite: 2 },
};
export const DIR_LIST = [DIR.north, DIR.east, DIR.south, DIR.west];

export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function cellKey(x, y) { return `${x},${y}`; }
export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;
}

function carvePerfectMaze(cols, rows, rand) {
  const walls = new Array(cols * rows).fill(15);
  const seen = new Array(cols * rows).fill(false);
  const stack = [[0, 0]];
  seen[0] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIR_LIST.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rand() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opposite;
    seen[ny * cols + nx] = true;
    stack.push([nx, ny]);
  }
  return walls;
}

function braidLoops(walls, cols, rows, count, rand) {
  let opened = 0, guard = 0;
  while (opened < count && guard++ < 400) {
    const x = Math.floor(rand() * cols), y = Math.floor(rand() * rows);
    const d = DIR_LIST[Math.floor(rand() * 4)];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (!(walls[y * cols + x] & d.bit)) continue;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opposite;
    opened++;
  }
}

export function openNeighbours(maze, x, y, blockedEdges = null) {
  const out = [];
  const w = maze.walls[y * maze.cols + x];
  for (const d of DIR_LIST) {
    if (w & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    if (blockedEdges && blockedEdges.has(edgeKey(x, y, nx, ny))) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

export function findPath(maze, from, to, blockedEdges = null) {
  const prev = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const n of openNeighbours(maze, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      queue.push({ x: n.x, y: n.y });
    }
    const portal = maze.portals?.find((p) => p.x === cur.x && p.y === cur.y);
    if (portal) {
      const k = cellKey(portal.pairX, portal.pairY);
      if (!prev.has(k)) { prev.set(k, cur); queue.push({ x: portal.pairX, y: portal.pairY }); }
    }
  }
  if (!prev.has(cellKey(to.x, to.y))) return null;
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur) { path.push(cur); cur = prev.get(cellKey(cur.x, cur.y)); }
  return path.reverse();
}

export function reachableCells(maze, from, blockedEdges) {
  const seen = new Set([cellKey(from.x, from.y)]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of openNeighbours(maze, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (seen.has(k)) continue;
      seen.add(k); queue.push({ x: n.x, y: n.y });
    }
  }
  return seen;
}

function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (openNeighbours(maze, x, y).length === 1) out.push({ x, y });
  }
  return out;
}

function shuffled(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generateVaultMaze(level) {
  const rand = seededRandom(level.seed);
  const { cols, rows } = level;
  const walls = carvePerfectMaze(cols, rows, rand);
  braidLoops(walls, cols, rows, level.braid, rand);
  const maze = {
    cols, rows, walls,
    start: { x: 0, y: rows - 1 },
    exit: { x: cols - 1, y: 0 },
    doors: [], keycards: [], loot: [], lasers: [], sentries: [], portals: [],
    solution: [],
  };
  maze.solution = findPath(maze, maze.start, maze.exit) || [];
  const used = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);
  const solSet = new Set(maze.solution.map((c) => cellKey(c.x, c.y)));

  // Locked doors sit ON the solution, so the keycard detour is mandatory.
  const doorEdges = new Set();
  const fractions = level.doors === 1 ? [0.55] : level.doors === 2 ? [0.38, 0.72] : [0.3, 0.55, 0.8];
  fractions.slice(0, level.doors).forEach((f, i) => {
    const at = Math.max(2, Math.min(maze.solution.length - 3, Math.floor(maze.solution.length * f)));
    const a = maze.solution[at], b = maze.solution[at + 1];
    if (!a || !b) return;
    const color = KEYCARD_COLORS[i % KEYCARD_COLORS.length];
    const door = { ax: a.x, ay: a.y, bx: b.x, by: b.y, color: color.id, hex: color.hex, label: color.label, open: false };
    maze.doors.push(door);
    doorEdges.add(edgeKey(a.x, a.y, b.x, b.y));
  });

  // Each keycard hides in a dead end reachable before its own door.
  maze.doors.forEach((door, i) => {
    const blocked = new Set(maze.doors.slice(i).map((d) => edgeKey(d.ax, d.ay, d.bx, d.by)));
    const reach = reachableCells(maze, maze.start, blocked);
    let spots = deadEnds(maze).filter((c) => reach.has(cellKey(c.x, c.y)) && !used.has(cellKey(c.x, c.y)));
    if (!spots.length) spots = [...reach].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; })
      .filter((c) => !used.has(cellKey(c.x, c.y)) && !solSet.has(cellKey(c.x, c.y)));
    spots = shuffled(spots, rand);
    // Prefer a proper detour: far from the start, off the solution line.
    spots.sort((p, q) => (Math.abs(q.x - maze.start.x) + Math.abs(q.y - maze.start.y)) - (Math.abs(p.x - maze.start.x) + Math.abs(p.y - maze.start.y)));
    const spot = spots[Math.min(2, spots.length - 1)] || { x: 1, y: rows - 1 };
    maze.keycards.push({ x: spot.x, y: spot.y, color: door.color, hex: door.hex, label: door.label, taken: false });
    used.add(cellKey(spot.x, spot.y));
  });

  // Loot gems reward exploring dead ends and side corridors.
  const lootSpots = shuffled(deadEnds(maze).filter((c) => !used.has(cellKey(c.x, c.y))), rand);
  for (const spot of lootSpots.slice(0, level.loot)) {
    maze.loot.push({ x: spot.x, y: spot.y, taken: false, hue: rand() });
    used.add(cellKey(spot.x, spot.y));
  }
  let guard = 0;
  while (maze.loot.length < level.loot && guard++ < 300) {
    const x = Math.floor(rand() * cols), y = Math.floor(rand() * rows);
    if (used.has(cellKey(x, y))) continue;
    maze.loot.push({ x, y, taken: false, hue: rand() });
    used.add(cellKey(x, y));
  }

  // Lasers guard solution corridors: wait for the blink, or pay alarm.
  const laserSpots = shuffled(maze.solution.filter((c, idx) => idx > 3 && idx < maze.solution.length - 3 && !used.has(cellKey(c.x, c.y))), rand);
  laserSpots.slice(0, level.lasers).forEach((spot, i) => {
    maze.lasers.push({ x: spot.x, y: spot.y, phase: (i % 4) * 0.55, period: 2.2, onFor: 1.35 });
    used.add(cellKey(spot.x, spot.y));
  });

  // Sentries patrol a corridor stretch back and forth.
  for (let i = 0; i < level.sentries; i++) {
    const anchor = maze.solution[Math.floor(maze.solution.length * (0.25 + 0.18 * i)) % maze.solution.length];
    if (!anchor) continue;
    const far = shuffled(deadEnds(maze), rand)[0] || maze.exit;
    const route = findPath(maze, anchor, far) || [anchor];
    const patrol = route.slice(0, Math.max(4, Math.min(9, route.length)));
    if (patrol.length > 1) maze.sentries.push({ route: patrol, t: rand() * patrol.length, speed: 1.15 + i * 0.14, x: patrol[0].x, y: patrol[0].y, dir: 1 });
  }

  // Portal pairs: a shortcut for the bold, placed far apart. Retry until a
  // free pair is found so every deep vault really has its portals.
  for (let i = 0; i < level.portals; i++) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const a = { x: 1 + Math.floor(rand() * (cols - 2)), y: rows - 2 - Math.floor(rand() * 3) };
      const b = { x: cols - 2 - Math.floor(rand() * (cols - 2)), y: 1 + Math.floor(rand() * 3) };
      if (used.has(cellKey(a.x, a.y)) || used.has(cellKey(b.x, b.y))) continue;
      maze.portals.push({ x: a.x, y: a.y, pairX: b.x, pairY: b.y, id: i });
      maze.portals.push({ x: b.x, y: b.y, pairX: a.x, pairY: a.y, id: i });
      used.add(cellKey(a.x, a.y)); used.add(cellKey(b.x, b.y));
      break;
    }
  }
  return maze;
}

export function doorOnEdge(maze, ax, ay, bx, by) {
  const k = edgeKey(ax, ay, bx, by);
  return maze.doors.find((d) => edgeKey(d.ax, d.ay, d.bx, d.by) === k) || null;
}

export function isDeadEnd(maze, x, y) {
  return openNeighbours(maze, x, y).length === 1
    && !(x === maze.start.x && y === maze.start.y)
    && !(x === maze.exit.x && y === maze.exit.y);
}
