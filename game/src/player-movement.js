// Thief movement: instant keyboard steps with smooth interpolation between
// cells, click-to-pathfind for the mouse, keycard doors that swing open,
// loot and keycard pickups, laser trips, portals and the gold EXIT.

import { DIR, doorOnEdge, findPath, edgeKey, isDeadEnd } from './maze-generator.js';
import { announce, raiseAlarm, finishVault } from './game-state.js';
import { markExploredAround } from './minimap-chart.js';
import { laserAtCell, laserIsOn } from './laser-grids.js';
import { bleeps } from './audio-bleeps.js';

export const STEP_SECONDS = 0.115; // ~8.7 cells a second: brisk, never sluggish

export function blockedDoorEdges(game) {
  const blocked = new Set();
  for (const d of game.maze.doors) {
    if (!d.open && !game.keysHeld.has(d.color)) blocked.add(edgeKey(d.ax, d.ay, d.bx, d.by));
  }
  return blocked;
}

export function tryStep(game, dirName) {
  const p = game.player;
  if (p.moving) return false;
  const d = DIR[dirName];
  const nx = p.x + d.dx, ny = p.y + d.dy;
  p.faceX = d.dx; p.faceY = d.dy;
  if (nx < 0 || ny < 0 || nx >= game.maze.cols || ny >= game.maze.rows) { bleeps.bump(); return false; }
  const walls = game.maze.walls[p.y * game.maze.cols + p.x];
  if (walls & d.bit) { bleeps.bump(); game.shake = Math.max(game.shake, 0.12); return false; }
  const door = doorOnEdge(game.maze, p.x, p.y, nx, ny);
  if (door && !door.open) {
    if (game.keysHeld.has(door.color)) {
      door.open = true;
      bleeps.door();
      announce(game, `${door.label} DOOR OPEN - KEYCARD ACCEPTED`);
    } else {
      bleeps.locked();
      announce(game, `LOCKED: FIND THE ${door.label} KEYCARD`, 2.2);
      game.shake = Math.max(game.shake, 0.18);
      return false;
    }
  }
  p.moving = { fromX: p.x, fromY: p.y, toX: nx, toY: ny, t: 0 };
  return true;
}

export function pathfindTo(game, tx, ty) {
  const path = findPath(game.maze, { x: game.player.x, y: game.player.y }, { x: tx, y: ty }, blockedDoorEdges(game));
  if (!path || path.length < 2) {
    if (path) return false;
    announce(game, 'NO ROUTE THERE - A LOCKED DOOR BLOCKS THE WAY', 2.2);
    bleeps.locked();
    return false;
  }
  game.player.path = path.slice(1);
  return true;
}

function directionBetween(a, b) {
  if (b.x > a.x) return 'east';
  if (b.x < a.x) return 'west';
  if (b.y > a.y) return 'south';
  return 'north';
}

export function updatePlayer(game, dt, heldDir) {
  const p = game.player;
  if (p.invuln > 0) p.invuln -= dt;
  if (!p.moving) {
    if (heldDir) { p.path = []; tryStep(game, heldDir); }
    else if (p.path.length) {
      const next = p.path[0];
      if (Math.abs(next.x - p.x) + Math.abs(next.y - p.y) === 1) {
        if (tryStep(game, directionBetween(p, next))) p.path.shift();
        else p.path = [];
      } else {
        // Portal hop inside a clicked route.
        p.x = next.x; p.y = next.y; p.px = next.x; p.py = next.y;
        p.path.shift();
        onArriveCell(game);
      }
    }
  }
  if (p.moving) {
    p.moving.t += dt / STEP_SECONDS;
    const t = Math.min(1, p.moving.t);
    const ease = t * t * (3 - 2 * t);
    p.px = p.moving.fromX + (p.moving.toX - p.moving.fromX) * ease;
    p.py = p.moving.fromY + (p.moving.toY - p.moving.fromY) * ease;
    if (t >= 1) {
      p.x = p.moving.toX; p.y = p.moving.toY;
      p.px = p.x; p.py = p.y;
      p.moving = null;
      game.steps += 1;
      bleeps.step();
      onArriveCell(game);
    }
  }
}

export function onArriveCell(game) {
  const p = game.player;
  markExploredAround(game, p.x, p.y, 2);
  for (const k of game.maze.keycards) {
    if (!k.taken && k.x === p.x && k.y === p.y) {
      k.taken = true;
      game.keysHeld.add(k.color);
      bleeps.keycard();
      announce(game, `${k.label} KEYCARD STOLEN - FIND THE ${k.label} DOOR`);
    }
  }
  for (const gem of game.maze.loot) {
    if (!gem.taken && gem.x === p.x && gem.y === p.y) {
      gem.taken = true;
      game.lootGot += 1;
      bleeps.loot();
      announce(game, `LOOT +1  (${game.lootGot}/${game.maze.loot.length} GEMS)`, 1.4);
    }
  }
  const laser = laserAtCell(game.maze, p.x, p.y);
  if (laser && laserIsOn(laser, game.clock) && p.invuln <= 0) {
    p.invuln = 1.2;
    bleeps.laser();
    game.shake = 0.45;
    const full = raiseAlarm(game, 22, 'LASER TRIPPED! ALARM +22 - CROSS WHEN DARK');
    if (full) caughtBySecurity(game);
    return;
  }
  const portal = game.maze.portals.find((q) => q.x === p.x && q.y === p.y);
  if (portal && p.invuln <= 0) {
    p.x = portal.pairX; p.y = portal.pairY; p.px = p.x; p.py = p.y;
    p.invuln = 1.0;
    bleeps.portal();
    announce(game, 'PORTAL! THE VAULT FOLDS IN HALF', 1.8);
    markExploredAround(game, p.x, p.y, 2);
    return;
  }
  if (p.x === game.maze.exit.x && p.y === game.maze.exit.y) {
    bleeps.win();
    finishVault(game);
    return;
  }
  if (isDeadEnd(game.maze, p.x, p.y)) {
    bleeps.deadEnd();
    announce(game, 'DEAD END - THE MAP REMEMBERS IT', 1.5);
  }
}

export function caughtBySecurity(game) {
  game.caught += 1;
  game.alarm = 35;
  game.time += 10;
  const p = game.player;
  p.x = game.maze.start.x; p.y = game.maze.start.y;
  p.px = p.x; p.py = p.y; p.moving = null; p.path = []; p.invuln = 2;
  bleeps.caught();
  game.shake = 0.7;
  announce(game, 'CAUGHT! DUMPED AT THE ENTRANCE, +10s ON THE CLOCK', 3);
  markExploredAround(game, p.x, p.y, 2);
}

export function sentryCaughtPlayer(game) {
  bleeps.alarm();
  game.shake = 0.55;
  const full = raiseAlarm(game, 30, 'SENTRY SPOTTED YOU! ALARM +30');
  game.player.invuln = 1.6;
  if (full) { caughtBySecurity(game); return; }
  // Shoved back to the entrance: the wrong turn costs the whole run back.
  const p = game.player;
  p.x = game.maze.start.x; p.y = game.maze.start.y;
  p.px = p.x; p.py = p.y; p.moving = null; p.path = [];
  game.time += 5;
  announce(game, 'SENTRY SPOTTED YOU! BACK TO THE ENTRANCE, +5s', 2.6);
}
