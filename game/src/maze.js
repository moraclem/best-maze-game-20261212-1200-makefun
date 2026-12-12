// maze.js — seeded maze generation, placement of key/oil/thorns, and pathfinding.

// Deterministic RNG so every depth is the same fair maze for every cartographer.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

// Recursive-backtracker maze, then a few walls knocked through ("braided")
// so there is more than one honest route and a wrong turn is a choice, not a trap.
export function generateMaze(level) {
  const { cols, rows } = level;
  const rng = makeRng(level.seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const maze = { cols, rows, cells, sparePassages: [] };
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, nx: cur.x + d.dx, ny: cur.y + d.dy }))
      .filter(({ nx, ny }) => inBounds(maze, nx, ny) && !cells[cellIndex(maze, nx, ny)].visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, nx, ny } = options[Math.floor(rng() * options.length)];
    const next = cells[cellIndex(maze, nx, ny)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Braid: open extra loops; remember them so the Shifting Hedge can breathe.
  for (const cell of cells) {
    for (const d of DIRS) {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      if (!inBounds(maze, nx, ny) || !cell.walls[d.wall]) continue;
      if (rng() < level.braid) {
        cell.walls[d.wall] = false;
        cells[cellIndex(maze, nx, ny)].walls[d.opposite] = false;
        maze.sparePassages.push({ x: cell.x, y: cell.y, wall: d.wall, nx, ny, opposite: d.opposite, open: true });
      }
    }
  }
  return maze;
}

export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (!cell.walls[d.wall] && inBounds(maze, x + d.dx, y + d.dy)) {
      out.push({ x: x + d.dx, y: y + d.dy, dir: d });
    }
  }
  return out;
}

export function isDeadEnd(maze, x, y) {
  return openNeighbours(maze, x, y).length === 1;
}

// Breadth-first distances from a cell: used for placement and click-to-walk.
export function distanceMap(maze, sx, sy) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] === -1) { dist[i] = dist[cellIndex(maze, cur.x, cur.y)] + 1; queue.push(n); }
    }
  }
  return dist;
}

export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map();
  const seen = new Set([cellIndex(maze, sx, sy)]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, n.x, n.y);
      if (seen.has(i)) continue;
      seen.add(i);
      prev.set(i, cur);
      if (n.x === tx && n.y === ty) {
        const path = [];
        let step = { x: tx, y: ty };
        while (!(step.x === sx && step.y === sy)) {
          path.unshift(step);
          step = prev.get(cellIndex(maze, step.x, step.y));
        }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

// Place start bottom-left, the gate at the farthest cell, keys in far dead ends
// (worth the detour), oil along the way, thorn mire in other dead ends.
export function placeFeatures(maze, level) {
  const rng = makeRng(level.seed * 7 + 13);
  const start = { x: 0, y: maze.rows - 1 };
  const fromStart = distanceMap(maze, start.x, start.y);
  let exit = start, best = -1;
  for (const cell of maze.cells) {
    const d = fromStart[cellIndex(maze, cell.x, cell.y)];
    if (d > best) { best = d; exit = { x: cell.x, y: cell.y }; }
  }
  const taken = new Set([cellIndex(maze, start.x, start.y), cellIndex(maze, exit.x, exit.y)]);
  const deadEnds = maze.cells
    .filter((c) => isDeadEnd(maze, c.x, c.y) && !taken.has(cellIndex(maze, c.x, c.y)))
    .sort((a, b) => fromStart[cellIndex(maze, b.x, b.y)] - fromStart[cellIndex(maze, a.x, a.y)]);
  const keys = [];
  for (const cell of deadEnds) {
    if (keys.length >= level.keys) break;
    // Spread keys apart: skip dead ends huddled next to an earlier key.
    if (keys.some((k) => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) < 6)) continue;
    keys.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellIndex(maze, cell.x, cell.y));
  }
  while (keys.length < level.keys) { // fallback: farthest free cell
    let cell = null, d = -1;
    for (const c of maze.cells) {
      const i = cellIndex(maze, c.x, c.y);
      if (!taken.has(i) && fromStart[i] > d) { d = fromStart[i]; cell = c; }
    }
    keys.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellIndex(maze, cell.x, cell.y));
  }
  const thorns = new Set();
  for (const cell of deadEnds) {
    if (thorns.size >= level.thorns) break;
    const i = cellIndex(maze, cell.x, cell.y);
    if (!taken.has(i) && rng() < 0.85) { thorns.add(i); taken.add(i); }
  }
  const oilFlasks = [];
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y) || [];
  for (let k = 0; k < level.oilFlasks; k++) {
    const at = solution[Math.floor(((k + 1) / (level.oilFlasks + 1)) * solution.length)];
    if (!at) continue;
    // Nudge each flask a couple of cells off the true route: a small detour pays.
    const near = maze.cells.filter((c) =>
      Math.abs(c.x - at.x) + Math.abs(c.y - at.y) <= 2 &&
      !taken.has(cellIndex(maze, c.x, c.y)));
    if (!near.length) continue;
    const cell = near[Math.floor(rng() * near.length)];
    oilFlasks.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cellIndex(maze, cell.x, cell.y));
  }
  return { start, exit, keys, thorns, oilFlasks, solutionLength: solution.length };
}
