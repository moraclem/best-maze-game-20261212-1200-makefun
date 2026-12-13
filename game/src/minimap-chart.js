// The chart: a MAP panel that inks in as you explore. Visited corridors glow,
// the thief is a white dot, keycards and the gold EXIT appear once charted.

import { cellKey, DIR_LIST } from './maze-generator.js';

export function markExploredAround(game, cx, cy, radius = 2) {
  if (!game.maze) return;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) game.explored.add(cellKey(x, y));
    }
  }
}

export function chartAlongPath(game, path, radius = 2) {
  for (const cell of path) markExploredAround(game, cell.x, cell.y, radius);
}

export function drawMinimap(ctx, game, box) {
  const { x, y, w, h } = box;
  ctx.save();
  ctx.fillStyle = '#050a24';
  ctx.strokeStyle = '#1de9ff';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1de9ff';
  ctx.font = '900 26px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('MAP', x + 16, y + 26);
  const pct = game.maze ? Math.round((game.explored.size / (game.maze.cols * game.maze.rows)) * 100) : 0;
  ctx.fillStyle = '#9be7ff';
  ctx.font = '700 19px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}% charted`, x + w - 16, y + 26);
  if (!game.maze) { ctx.restore(); return; }
  const maze = game.maze;
  const inner = { x: x + 14, y: y + 48, w: w - 28, h: h - 62 };
  const cell = Math.min(inner.w / maze.cols, inner.h / maze.rows);
  const ox = inner.x + (inner.w - cell * maze.cols) / 2;
  const oy = inner.y + (inner.h - cell * maze.rows) / 2;
  // Uncharted vault: faint grid so the map's shape is promised, not given.
  ctx.fillStyle = 'rgba(29,233,255,0.07)';
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    if (!game.explored.has(cellKey(cx, cy))) continue;
    ctx.fillStyle = 'rgba(0,229,255,0.34)';
    ctx.fillRect(ox + cx * cell + 0.5, oy + cy * cell + 0.5, cell - 1, cell - 1);
    const walls = maze.walls[cy * maze.cols + cx];
    ctx.strokeStyle = '#7df3ff';
    ctx.lineWidth = Math.max(1.4, cell * 0.14);
    ctx.beginPath();
    for (const d of DIR_LIST) {
      if (!(walls & d.bit)) continue;
      const px = ox + cx * cell, py = oy + cy * cell;
      if (d.dy === -1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (d.dy === 1) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (d.dx === -1) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (d.dx === 1) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    }
    ctx.stroke();
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const k of maze.keycards) if (!k.taken && game.explored.has(cellKey(k.x, k.y))) dot(k.x, k.y, k.hex, cell * 0.3);
  for (const d of maze.doors) if (!d.open) dot((d.ax + d.bx) / 2, (d.ay + d.by) / 2, d.hex, cell * 0.26);
  // EXIT marker: gold star, shown once charted (and pulsing at the vault edge).
  const exitSeen = game.explored.has(cellKey(maze.exit.x, maze.exit.y));
  if (exitSeen) {
    dot(maze.exit.x, maze.exit.y, '#ffd740', cell * 0.46);
    ctx.fillStyle = '#3a2a00';
    ctx.font = `900 ${Math.max(10, cell * 0.7)}px Arial`;
    ctx.textAlign = 'center';
    ctx.fillText('★', ox + (maze.exit.x + 0.5) * cell, oy + (maze.exit.y + 0.55) * cell);
    ctx.fillStyle = '#ffd740';
    ctx.font = '900 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('EXIT', ox + (maze.exit.x + 0.5) * cell - cell * 0.6, oy + (maze.exit.y + 0.55) * cell);
  }
  dot(game.player.px, game.player.py, '#ffffff', Math.max(3.4, cell * 0.34));
  ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + (game.player.px + 0.5) * cell, oy + (game.player.py + 0.5) * cell, Math.max(5, cell * 0.48), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
