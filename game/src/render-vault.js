// Drawing the vault itself: glowing cyan walls on deep navy, magenta laser
// grids, coloured keycard doors, loot gems, red sentry drones, portals, the
// bright thief and a gold EXIT door nobody can miss, even as a thumbnail.

import { DIR_LIST, cellKey } from './maze-generator.js';
import { laserIsOn, laserWarning } from './laser-grids.js';
import { roundRect } from './minimap-chart.js';

export const MAZE_BOX = { x: 24, y: 116, w: 888, h: 660 };
export const PANEL_BOX = { x: 928, y: 116, w: 328, h: 660 };

export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_BOX.w / maze.cols, MAZE_BOX.h / maze.rows);
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - cell * maze.cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - cell * maze.rows) / 2,
  };
}

export function cellCenter(geo, x, y) {
  return { px: geo.ox + (x + 0.5) * geo.cell, py: geo.oy + (y + 0.5) * geo.cell };
}

export function drawBackdrop(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 1280, 800);
  grad.addColorStop(0, '#070b26');
  grad.addColorStop(0.55, '#05081e');
  grad.addColorStop(1, '#0b0624');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(29,233,255,0.05)';
  for (let x = 20; x < 1280; x += 44) for (let y = 18; y < 800; y += 44) {
    ctx.fillRect(x, y, 2, 2);
  }
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255,23,68,${0.16 * game.flash})`;
    ctx.fillRect(0, 0, 1280, 800);
  }
}

function drawFloor(ctx, game, geo) {
  const { maze } = game;
  ctx.fillStyle = '#04061a';
  roundRect(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, 16);
  ctx.fill();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const seen = game.explored.has(cellKey(x, y));
    ctx.fillStyle = seen
      ? ((x + y) % 2 ? '#10245c' : '#0d1d4e')
      : ((x + y) % 2 ? '#0a1438' : '#08102e');
    ctx.fillRect(geo.ox + x * geo.cell + 1, geo.oy + y * geo.cell + 1, geo.cell - 2, geo.cell - 2);
  }
}

function drawWalls(ctx, game, geo) {
  const { maze, level } = game;
  ctx.save();
  ctx.strokeStyle = level.accent;
  ctx.lineWidth = Math.max(4, geo.cell * 0.16);
  ctx.lineCap = 'round';
  ctx.shadowColor = level.accent;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const walls = maze.walls[y * maze.cols + x];
    const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell, c = geo.cell;
    if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + c, py); }
    if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + c); }
    if (y === maze.rows - 1 && (walls & 4)) { ctx.moveTo(px, py + c); ctx.lineTo(px + c, py + c); }
    if (x === maze.cols - 1 && (walls & 2)) { ctx.moveTo(px + c, py); ctx.lineTo(px + c, py + c); }
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1.4, geo.cell * 0.05);
  ctx.stroke();
  ctx.restore();
}

function drawExitDoor(ctx, game, geo) {
  const { maze } = game;
  const { px, py } = cellCenter(geo, maze.exit.x, maze.exit.y);
  const c = geo.cell;
  const pulse = 0.75 + 0.25 * Math.sin(game.clock * 4);
  ctx.save();
  ctx.shadowColor = '#ffd740';
  ctx.shadowBlur = 26 * pulse;
  const grad = ctx.createLinearGradient(px - c / 2, py - c / 2, px + c / 2, py + c / 2);
  grad.addColorStop(0, '#ffe082'); grad.addColorStop(0.5, '#ffb300'); grad.addColorStop(1, '#ff8f00');
  ctx.fillStyle = grad;
  roundRect(ctx, px - c * 0.48, py - c * 0.48, c * 0.96, c * 0.96, 7);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#3a2a00';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.max(13, c * 0.4)}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText('EXIT', px, py - c * 0.12);
  ctx.font = `900 ${Math.max(11, c * 0.34)}px Arial`;
  ctx.fillText('★', px, py + c * 0.24);
  ctx.restore();
}

function drawEntrance(ctx, game, geo) {
  const { px, py } = cellCenter(geo, game.maze.start.x, game.maze.start.y);
  ctx.save();
  ctx.fillStyle = 'rgba(105,240,174,0.2)';
  ctx.beginPath(); ctx.arc(px, py, geo.cell * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#69f0ae';
  ctx.font = `900 ${Math.max(9, geo.cell * 0.26)}px Arial`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('IN', px, py);
  ctx.restore();
}

function drawKeycardsAndDoors(ctx, game, geo) {
  const c = geo.cell;
  for (const door of game.maze.doors) {
    if (door.open) continue;
    const a = cellCenter(geo, door.ax, door.ay);
    const b = cellCenter(geo, door.bx, door.by);
    const mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2;
    const vertical = door.ax !== door.bx;
    ctx.save();
    ctx.shadowColor = door.hex; ctx.shadowBlur = 14;
    ctx.fillStyle = door.hex;
    if (vertical) roundRect(ctx, mx - c * 0.19, my - c * 0.5, c * 0.38, c, 6);
    else roundRect(ctx, mx - c * 0.5, my - c * 0.19, c, c * 0.38, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b0624';
    for (let i = -1; i <= 1; i++) {
      if (vertical) ctx.fillRect(mx - c * 0.19, my + i * c * 0.3 - 2, c * 0.38, 4);
      else ctx.fillRect(mx + i * c * 0.3 - 2, my - c * 0.19, 4, c * 0.38);
    }
    // Padlock medallion: white disc, dark keyhole - readable at any size.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(mx, my, c * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0b0624'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#0b0624';
    ctx.beginPath(); ctx.arc(mx, my - c * 0.05, c * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(mx - c * 0.035, my - c * 0.03, c * 0.07, c * 0.15);
    ctx.restore();
  }
  for (const k of game.maze.keycards) {
    if (k.taken) continue;
    const { px, py } = cellCenter(geo, k.x, k.y);
    const bob = Math.sin(game.clock * 3 + k.x) * c * 0.05;
    ctx.save();
    ctx.shadowColor = k.hex; ctx.shadowBlur = 18;
    ctx.fillStyle = k.hex;
    roundRect(ctx, px - c * 0.4, py - c * 0.29 + bob, c * 0.8, c * 0.58, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(11,6,36,0.85)';
    ctx.fillRect(px - c * 0.4, py - c * 0.13 + bob, c * 0.8, c * 0.15);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(10, c * 0.3)}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('KEY', px, py + c * 0.15 + bob);
    ctx.strokeStyle = k.hex; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py + bob, c * (0.46 + 0.05 * Math.sin(game.clock * 4)), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawLoot(ctx, game, geo) {
  const c = geo.cell;
  const gemColors = ['#69f0ae', '#ff80ab', '#84ffff', '#ea80fc'];
  game.maze.loot.forEach((gem, i) => {
    if (gem.taken) return;
    const { px, py } = cellCenter(geo, gem.x, gem.y);
    const s = c * (0.3 + 0.04 * Math.sin(game.clock * 3 + i * 1.7));
    ctx.save();
    ctx.shadowColor = gemColors[i % gemColors.length]; ctx.shadowBlur = 13;
    ctx.fillStyle = gemColors[i % gemColors.length];
    ctx.beginPath();
    ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.72, py); ctx.lineTo(px, py + s); ctx.lineTo(px - s * 0.72, py);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(px, py - s * 0.55); ctx.lineTo(px + s * 0.36, py - s * 0.05); ctx.lineTo(px - s * 0.36, py - s * 0.05);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  });
}

function drawLasers(ctx, game, geo) {
  const c = geo.cell;
  for (const laser of game.maze.lasers) {
    const { px, py } = cellCenter(geo, laser.x, laser.y);
    const on = laserIsOn(laser, game.clock);
    const warn = laserWarning(laser, game.clock);
    ctx.save();
    ctx.fillStyle = '#37474f';
    roundRect(ctx, px - c * 0.46, py - c * 0.52, c * 0.92, c * 0.16, 4); ctx.fill();
    roundRect(ctx, px - c * 0.46, py + c * 0.36, c * 0.92, c * 0.16, 4); ctx.fill();
    if (on || (warn && Math.sin(game.clock * 22) > 0)) {
      ctx.shadowColor = '#ff2d95'; ctx.shadowBlur = on ? 16 : 6;
      ctx.strokeStyle = on ? '#ff2d95' : 'rgba(255,45,149,0.55)';
      ctx.lineWidth = Math.max(2.6, c * 0.09);
      ctx.beginPath();
      for (const off of [-0.28, 0, 0.28]) {
        ctx.moveTo(px + off * c, py - c * 0.36);
        ctx.lineTo(px + off * c, py + c * 0.36);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,45,149,0.3)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (const off of [-0.28, 0, 0.28]) {
        ctx.moveTo(px + off * c, py - c * 0.36);
        ctx.lineTo(px + off * c, py + c * 0.36);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

function drawPortals(ctx, game, geo) {
  const c = geo.cell;
  for (const portal of game.maze.portals) {
    const { px, py } = cellCenter(geo, portal.x, portal.y);
    ctx.save();
    ctx.shadowColor = '#b388ff'; ctx.shadowBlur = 18;
    for (let ring = 0; ring < 3; ring++) {
      ctx.strokeStyle = ['#b388ff', '#7c4dff', '#84ffff'][ring];
      ctx.lineWidth = Math.max(2.4, c * 0.09);
      ctx.beginPath();
      const r = c * (0.44 - ring * 0.12);
      const start = game.clock * (1.6 + ring * 0.7) + ring * 2.1;
      ctx.arc(px, py, r, start, start + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px, py, c * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawSentries(ctx, game, geo) {
  const c = geo.cell;
  for (const s of game.maze.sentries) {
    const { px, py } = cellCenter(geo, s.x, s.y);
    ctx.save();
    // Vision cone first, so the danger zone reads before the drone does.
    const ang = Math.atan2(s.faceY || 0, s.faceX || 1);
    const cone = ctx.createRadialGradient(px, py, 4, px, py, c * 1.7);
    cone.addColorStop(0, 'rgba(255,23,68,0.34)');
    cone.addColorStop(1, 'rgba(255,23,68,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, c * 1.7, ang - 0.55, ang + 0.55);
    ctx.closePath(); ctx.fill();
    ctx.shadowColor = '#ff1744'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(px, py, c * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff1744'; ctx.lineWidth = Math.max(2.4, c * 0.08); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff1744';
    ctx.beginPath(); ctx.arc(px + Math.cos(ang) * c * 0.1, py + Math.sin(ang) * c * 0.1, c * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px + Math.cos(ang) * c * 0.14, py + Math.sin(ang) * c * 0.14, c * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 2.4;
    for (const a of [0.7, 2.4, 4.2, 5.6]) {
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a + game.clock * 6) * c * 0.34, py + Math.sin(a + game.clock * 6) * c * 0.34);
      ctx.lineTo(px + Math.cos(a + game.clock * 6) * c * 0.46, py + Math.sin(a + game.clock * 6) * c * 0.46);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawThief(ctx, game, geo) {
  const p = game.player;
  const { px, py } = cellCenter(geo, p.px, p.py);
  const c = geo.cell;
  const bob = p.moving ? Math.abs(Math.sin(game.clock * 16)) * c * 0.05 : Math.sin(game.clock * 3) * c * 0.02;
  ctx.save();
  if (p.invuln > 0 && Math.sin(game.clock * 18) > 0.3) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(px, py + c * 0.34, c * 0.3, c * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = '#ffd740'; ctx.shadowBlur = 20;
  // Loot sack on the back.
  ctx.fillStyle = '#69f0ae';
  ctx.beginPath(); ctx.arc(px - p.faceX * c * 0.3, py - bob + c * 0.12, c * 0.2, 0, Math.PI * 2); ctx.fill();
  // Hooded body: bright yellow so the thief pops on navy.
  ctx.fillStyle = '#ffd740';
  ctx.beginPath(); ctx.arc(px, py - bob, c * 0.36, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(px + p.faceX * c * 0.07, py - bob - c * 0.05, c * 0.27, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = '#ffe0b2';
  ctx.beginPath(); ctx.arc(px + p.faceX * c * 0.08, py - bob + c * 0.02, c * 0.21, 0, Math.PI * 2); ctx.fill();
  // Mask stripe with two eyes: unmistakably a thief.
  ctx.fillStyle = '#14142e';
  roundRect(ctx, px + p.faceX * c * 0.08 - c * 0.21, py - bob - c * 0.07, c * 0.42, c * 0.16, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const off of [-0.09, 0.09]) {
    ctx.beginPath();
    ctx.arc(px + p.faceX * c * 0.08 + off * c + p.faceX * c * 0.03, py - bob + c * 0.01, c * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(px, py - bob, c * 0.44, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawClickPath(ctx, game, geo) {
  if (!game.player.path.length) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255,215,64,0.9)';
  for (const cell of game.player.path) {
    const { px, py } = cellCenter(geo, cell.x, cell.y);
    ctx.beginPath(); ctx.arc(px, py, Math.max(3, geo.cell * 0.11), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawVault(ctx, game) {
  if (!game.maze) return;
  const geo = mazeGeometry(game.maze);
  ctx.save();
  if (game.shake > 0) {
    const s = game.shake * 9;
    ctx.translate(Math.sin(game.clock * 70) * s, Math.cos(game.clock * 63) * s);
  }
  drawFloor(ctx, game, geo);
  drawClickPath(ctx, game, geo);
  drawEntrance(ctx, game, geo);
  drawLoot(ctx, game, geo);
  drawPortals(ctx, game, geo);
  drawLasers(ctx, game, geo);
  drawKeycardsAndDoors(ctx, game, geo);
  drawExitDoor(ctx, game, geo);
  drawWalls(ctx, game, geo);
  drawSentries(ctx, game, geo);
  drawThief(ctx, game, geo);
  ctx.restore();
  return geo;
}

export function cellFromPoint(game, px, py) {
  if (!game.maze) return null;
  const geo = mazeGeometry(game.maze);
  const x = Math.floor((px - geo.ox) / geo.cell);
  const y = Math.floor((py - geo.oy) / geo.cell);
  if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) return null;
  return { x, y };
}
