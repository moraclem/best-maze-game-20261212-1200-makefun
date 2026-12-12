// render.js — all canvas drawing: maze, lantern light, chart, HUD and screens.

import { VIEW, CONTROLS } from './config.js';
import { cellIndex } from './maze.js';
import { formatClock, scoreRun, starRating, exploredPercent, lanternRadius } from './state.js';

export const BOARD = { x: 24, y: 104, w: 876, h: 664 };
export const PANEL = { x: 924, y: 104, w: 332, h: 664 };

export function cellSize(run) {
  return Math.min(BOARD.w / run.maze.cols, BOARD.h / run.maze.rows);
}
export function boardOrigin(run) {
  const cs = cellSize(run);
  return {
    cs,
    ox: BOARD.x + (BOARD.w - cs * run.maze.cols) / 2,
    oy: BOARD.y + (BOARD.h - cs * run.maze.rows) / 2,
  };
}
export function cellAtPixel(run, px, py) {
  const { cs, ox, oy } = boardOrigin(run);
  const x = Math.floor((px - ox) / cs);
  const y = Math.floor((py - oy) / cs);
  if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) return null;
  return { x, y };
}

// Stable pseudo-random per cell so hedge leaves do not shimmer between frames.
function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawScene(ctx, run, nowMs, screen) {
  const pal = run.level.palette;
  ctx.fillStyle = pal.sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawStars(ctx, pal);
  drawHud(ctx, run, nowMs);
  drawMaze(ctx, run, nowMs);
  drawPanel(ctx, run, nowMs);
  if (run.flashUntil > nowMs) {
    ctx.fillStyle = 'rgba(255,70,50,0.16)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawVignette(ctx);
  if (screen === 'start') drawStartScreen(ctx, run, nowMs);
  if (screen === 'intro') drawIntroCard(ctx, run);
  if (screen === 'win') drawWinScreen(ctx, run, nowMs);
}

function drawStars(ctx, pal) {
  ctx.fillStyle = pal.dim;
  for (let i = 0; i < 90; i++) {
    const x = cellHash(i, 7, 1) * VIEW.width;
    const y = cellHash(i, 13, 2) * 96;
    ctx.globalAlpha = 0.25 + cellHash(i, 3, 3) * 0.6;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, run, nowMs) {
  const pal = run.level.palette;
  roundRect(ctx, 24, 16, VIEW.width - 48, 76, 14);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.strokeStyle = pal.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'THE LANTERN CARTOGRAPHER', 44, 40, 21, pal.accent);
  text(ctx, `${run.level.depth} · ${run.level.name}`, 44, 68, 17, pal.dim, 'left', 400);

  const stats = [
    ['TIME', formatClock(run.elapsedMs)],
    ['STEPS', String(run.steps)],
    ['DEAD ENDS', String(run.deadEnds)],
    ['CHARTED', `${exploredPercent(run)}%`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 430 + i * 150;
    text(ctx, label, x, 34, 14, pal.dim, 'center');
    text(ctx, value, x, 64, 34, pal.ink, 'center');
  });

  // Brass keys held.
  text(ctx, 'KEYS', 1062, 34, 14, pal.dim, 'center');
  for (let i = 0; i < run.keys.length; i++) {
    drawKeyIcon(ctx, 1040 + i * 44, 64, 15, i < run.keysHeld ? pal.accent : 'rgba(255,255,255,0.22)');
  }

  // Lantern oil meter.
  text(ctx, 'LANTERN OIL', 1188, 34, 14, pal.dim, 'center');
  roundRect(ctx, 1128, 52, 120, 20, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  const oilW = Math.max(0, Math.min(1, run.oil / 100)) * 114;
  if (oilW > 4) {
    roundRect(ctx, 1131, 55, oilW, 14, 7);
    ctx.fillStyle = run.oil < 22 ? pal.danger : pal.accent;
    ctx.fill();
  }
  text(ctx, `${Math.round(run.oil)}`, 1188, 64, 15, '#1a1206', 'center');
  void nowMs;
}

function drawKeyIcon(ctx, x, y, r, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x - r * 0.4, y, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + r * 1.1, y);
  ctx.moveTo(x + r * 0.75, y);
  ctx.lineTo(x + r * 0.75, y + r * 0.55);
  ctx.moveTo(x + r * 1.1, y);
  ctx.lineTo(x + r * 1.1, y + r * 0.7);
  ctx.stroke();
}

function drawMaze(ctx, run, nowMs) {
  const pal = run.level.palette;
  const { cs, ox, oy } = boardOrigin(run);
  const mazeW = cs * run.maze.cols, mazeH = cs * run.maze.rows;

  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();

  // Everything maze-shaped stays inside the board (lantern glow included).
  ctx.save();
  roundRect(ctx, BOARD.x - 4, BOARD.y - 4, BOARD.w + 8, BOARD.h + 8, 14);
  ctx.clip();

  // Floors: charted ground is warm and clear, uncharted ground stays in dusk.
  for (const cell of run.maze.cells) {
    const explored = run.explored.has(cellIndex(run.maze, cell.x, cell.y));
    const checker = (cell.x + cell.y) % 2 === 0;
    ctx.fillStyle = explored
      ? (checker ? pal.exploredFloor : pal.floorAlt)
      : (checker ? pal.floor : pal.sky);
    ctx.fillRect(ox + cell.x * cs, oy + cell.y * cs, cs + 1, cs + 1);
    if (!explored) {
      ctx.fillStyle = 'rgba(4,8,14,0.52)';
      ctx.fillRect(ox + cell.x * cs, oy + cell.y * cs, cs + 1, cs + 1);
    }
  }

  drawFootprintsAndChalk(ctx, run, cs, ox, oy);
  drawFeatures(ctx, run, cs, ox, oy, nowMs);
  drawWalls(ctx, run, cs, ox, oy);
  drawLanternLight(ctx, run, cs, ox, oy, nowMs);
  drawExitGate(ctx, run, cs, ox, oy, nowMs); // over the walls: never hidden
  drawPlayer(ctx, run, cs, ox, oy, nowMs);
  drawCompass(ctx, run, cs, ox, oy, nowMs);
  drawParticles(ctx, run, cs, ox, oy, nowMs);
  ctx.restore();

  ctx.strokeStyle = pal.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, ox - 3, oy - 3, mazeW + 6, mazeH + 6, 10);
  ctx.stroke();

  if (run.message && run.messageUntil > nowMs) {
    const w = Math.min(820, 30 + run.message.length * 9.2);
    roundRect(ctx, BOARD.x + (BOARD.w - w) / 2, BOARD.y + BOARD.h - 52, w, 42, 12);
    ctx.fillStyle = 'rgba(8,12,10,0.88)';
    ctx.fill();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, run.message, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 31, 19, pal.ink, 'center', 400);
  }
}

function drawFootprintsAndChalk(ctx, run, cs, ox, oy) {
  const pal = run.level.palette;
  for (const [i, count] of run.footprints) {
    const x = i % run.maze.cols, y = Math.floor(i / run.maze.cols);
    ctx.fillStyle = pal.trail;
    ctx.globalAlpha = Math.min(0.85, 0.35 + count * 0.18);
    ctx.beginPath();
    ctx.arc(ox + (x + 0.38) * cs, oy + (y + 0.42) * cs, cs * 0.07, 0, Math.PI * 2);
    ctx.arc(ox + (x + 0.62) * cs, oy + (y + 0.62) * cs, cs * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, cs * 0.09);
  ctx.lineCap = 'round';
  for (const i of run.chalk) {
    const x = i % run.maze.cols, y = Math.floor(i / run.maze.cols);
    const cx = ox + (x + 0.5) * cs, cy = oy + (y + 0.5) * cs, r = cs * 0.26;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
}

function drawFeatures(ctx, run, cs, ox, oy, nowMs) {
  const pal = run.level.palette;
  const seen = (x, y) => run.explored.has(cellIndex(run.maze, x, y));

  // Thorn mire in dead ends (only once your light has found it).
  for (const i of run.thorns) {
    const x = i % run.maze.cols, y = Math.floor(i / run.maze.cols);
    if (!seen(x, y)) continue;
    const cx = ox + (x + 0.5) * cs, cy = oy + (y + 0.5) * cs;
    ctx.strokeStyle = run.sprungThorns.has(i) ? 'rgba(255,122,107,0.45)' : pal.danger;
    ctx.lineWidth = Math.max(2, cs * 0.07);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + cellHash(x, y, k) * 0.7;
      ctx.beginPath();
      ctx.moveTo(cx, cy + cs * 0.18);
      ctx.quadraticCurveTo(
        cx + Math.cos(a) * cs * 0.3, cy + Math.sin(a) * cs * 0.1,
        cx + Math.cos(a) * cs * 0.38, cy + Math.sin(a) * cs * 0.34);
      ctx.stroke();
    }
  }

  for (const flask of run.oilFlasks) {
    if (flask.taken || !seen(flask.x, flask.y)) continue;
    const cx = ox + (flask.x + 0.5) * cs, cy = oy + (flask.y + 0.5) * cs;
    const bob = Math.sin(nowMs / 420 + flask.x) * cs * 0.04;
    ctx.fillStyle = '#ffb347';
    roundRect(ctx, cx - cs * 0.16, cy - cs * 0.2 + bob, cs * 0.32, cs * 0.42, cs * 0.1);
    ctx.fill();
    ctx.fillStyle = '#7a4a12';
    ctx.fillRect(cx - cs * 0.08, cy - cs * 0.32 + bob, cs * 0.16, cs * 0.14);
    text(ctx, 'OIL', cx, cy + cs * 0.02 + bob, Math.max(9, cs * 0.24), '#3a2405', 'center');
  }

  for (const key of run.keys) {
    if (key.taken || !seen(key.x, key.y)) continue;
    const cx = ox + (key.x + 0.5) * cs, cy = oy + (key.y + 0.5) * cs;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs / 300);
    ctx.fillStyle = `rgba(255,209,102,${0.16 + pulse * 0.14})`;
    ctx.beginPath(); ctx.arc(cx, cy, cs * 0.46, 0, Math.PI * 2); ctx.fill();
    drawKeyIcon(ctx, cx, cy - cs * 0.06, cs * 0.34, '#ffd166');
    text(ctx, 'KEY', cx, cy + cs * 0.34, Math.max(10, cs * 0.26), '#ffd166', 'center');
  }

  // Start marker.
  const sx = ox + (run.start.x + 0.5) * cs, sy = oy + (run.start.y + 0.5) * cs;
  ctx.strokeStyle = pal.dim;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, cs * 0.3, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'START', sx, sy + cs * 0.02, Math.max(8, cs * 0.2), pal.dim, 'center');
}

function drawExitGate(ctx, run, cs, ox, oy, nowMs) {
  const pal = run.level.palette;
  const cx = ox + (run.exit.x + 0.5) * cs;
  const cy = oy + (run.exit.y + 0.5) * cs;
  const unlocked = run.keysHeld >= run.keys.length;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 360);

  // Beacon: the gate is always the brightest thing on the board.
  const beam = ctx.createLinearGradient(cx, cy - cs * 2.4, cx, cy);
  beam.addColorStop(0, 'rgba(125,255,154,0)');
  beam.addColorStop(1, `rgba(125,255,154,${0.28 + pulse * 0.18})`);
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cs * 0.3, cy - cs * 2.4, cs * 0.6, cs * 2.4);

  ctx.fillStyle = `rgba(125,255,154,${0.2 + pulse * 0.16})`;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 0.52, 0, Math.PI * 2); ctx.fill();

  // Stone arch with a glowing door.
  ctx.fillStyle = unlocked ? '#baffd0' : '#9fd8ae';
  roundRect(ctx, cx - cs * 0.3, cy - cs * 0.42, cs * 0.6, cs * 0.84, cs * 0.3);
  ctx.fill();
  ctx.fillStyle = unlocked ? '#1d7a3d' : '#2c5c40';
  roundRect(ctx, cx - cs * 0.2, cy - cs * 0.32, cs * 0.4, cs * 0.74, cs * 0.2);
  ctx.fill();
  ctx.strokeStyle = pal.exit;
  ctx.lineWidth = Math.max(2, cs * 0.06);
  roundRect(ctx, cx - cs * 0.3, cy - cs * 0.42, cs * 0.6, cs * 0.84, cs * 0.3);
  ctx.stroke();

  if (!unlocked) {
    // Padlock until every brass key is held.
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, cx - cs * 0.14, cy - cs * 0.02, cs * 0.28, cs * 0.26, 3);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(2, cs * 0.06);
    ctx.beginPath(); ctx.arc(cx, cy - cs * 0.04, cs * 0.11, Math.PI, 0); ctx.stroke();
  } else {
    text(ctx, '✓', cx, cy + cs * 0.05, Math.max(14, cs * 0.4), '#baffd0', 'center');
  }
  // Label pill so EXIT reads even when the board is shrunk; clamped inside
  // the board, and flipped below the gate when the gate hugs the top edge.
  const labelW = Math.max(64, cs * 1.6);
  const labelH = Math.max(22, cs * 0.44);
  const mazeW = cs * run.maze.cols;
  const labelCx = Math.max(ox + labelW / 2 + 2, Math.min(ox + mazeW - labelW / 2 - 2, cx));
  let labelY = cy - cs * 0.52 - labelH;
  if (labelY < oy + 3) labelY = cy + cs * 0.54;
  roundRect(ctx, labelCx - labelW / 2, labelY, labelW, labelH, 8);
  ctx.fillStyle = 'rgba(6,40,20,0.94)';
  ctx.fill();
  ctx.strokeStyle = pal.exit;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'EXIT →', labelCx, labelY + labelH / 2 + 1, Math.max(14, cs * 0.36), pal.exit, 'center');
}

function drawWalls(ctx, run, cs, ox, oy) {
  const pal = run.level.palette;
  ctx.lineCap = 'round';
  const segments = [];
  for (const cell of run.maze.cells) {
    const x0 = ox + cell.x * cs, y0 = oy + cell.y * cs;
    if (cell.walls.n) segments.push([x0, y0, x0 + cs, y0, cell]);
    if (cell.walls.w) segments.push([x0, y0, x0, y0 + cs, cell]);
    if (cell.y === run.maze.rows - 1 && cell.walls.s) segments.push([x0, y0 + cs, x0 + cs, y0 + cs, cell]);
    if (cell.x === run.maze.cols - 1 && cell.walls.e) segments.push([x0 + cs, y0, x0 + cs, y0 + cs, cell]);
  }
  // Thick dark body first, then a lit hedge/stone top.
  for (const pass of [0, 1]) {
    for (const [x1, y1, x2, y2] of segments) {
      ctx.strokeStyle = pass === 0 ? pal.wall : pal.wallTop;
      ctx.lineWidth = pass === 0 ? cs * 0.34 : cs * 0.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
  // Leaf / stone speckle along the tops, only where charted.
  ctx.fillStyle = pal.wallLeaf;
  for (const [x1, y1, x2, y2, cell] of segments) {
    if (!run.explored.has(cellIndex(run.maze, cell.x, cell.y))) continue;
    for (let k = 0; k < 3; k++) {
      const t = 0.18 + k * 0.32 + cellHash(cell.x, cell.y, k) * 0.12;
      const lx = x1 + (x2 - x1) * t + (cellHash(cell.y, cell.x, k + 9) - 0.5) * cs * 0.12;
      const ly = y1 + (y2 - y1) * t + (cellHash(cell.x, cell.y, k + 20) - 0.5) * cs * 0.12;
      ctx.globalAlpha = 0.55 + cellHash(cell.x, cell.y, k + 30) * 0.45;
      ctx.beginPath();
      ctx.arc(lx, ly, cs * (0.05 + cellHash(cell.x, cell.y, k + 40) * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawLanternLight(ctx, run, cs, ox, oy, nowMs) {
  const px = ox + (run.player.px + 0.5) * cs;
  const py = oy + (run.player.py + 0.5) * cs;
  const flicker = 1 + Math.sin(nowMs / 90) * 0.02 + Math.sin(nowMs / 37) * 0.015;
  const radius = lanternRadius(run) * cs * flicker;
  const glow = ctx.createRadialGradient(px, py, cs * 0.2, px, py, radius);
  glow.addColorStop(0, 'rgba(255,196,86,0.34)');
  glow.addColorStop(0.55, 'rgba(255,170,60,0.14)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
}

function drawPlayer(ctx, run, cs, ox, oy, nowMs) {
  const bump = run.bumpUntil > nowMs ? Math.sin(nowMs / 18) * 2.5 : 0;
  const cx = ox + (run.player.px + 0.5) * cs + bump;
  const cy = oy + (run.player.py + 0.5) * cs;
  const walking = !!run.walking;
  const bob = walking ? Math.abs(Math.sin(nowMs / 70)) * cs * 0.05 : Math.sin(nowMs / 500) * cs * 0.02;

  // Cloak.
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cs * 0.34 - bob);
  ctx.quadraticCurveTo(cx + cs * 0.34, cy + cs * 0.1, cx + cs * 0.26, cy + cs * 0.4);
  ctx.lineTo(cx - cs * 0.26, cy + cs * 0.4);
  ctx.quadraticCurveTo(cx - cs * 0.34, cy + cs * 0.1, cx, cy - cs * 0.34 - bob);
  ctx.fill();
  ctx.strokeStyle = '#8a5a10';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.arc(cx, cy - cs * 0.16 - bob, cs * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3a08';
  ctx.beginPath();
  ctx.arc(cx - cs * 0.06 + run.player.facing * cs * 0.03, cy - cs * 0.17 - bob, cs * 0.028, 0, Math.PI * 2);
  ctx.arc(cx + cs * 0.06 + run.player.facing * cs * 0.03, cy - cs * 0.17 - bob, cs * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // The lantern itself, swung out front.
  const lx = cx + run.player.facing * cs * 0.34;
  const ly = cy + cs * 0.12 - bob;
  ctx.strokeStyle = '#5a3a08';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx + run.player.facing * cs * 0.14, cy); ctx.lineTo(lx, ly - cs * 0.14); ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  roundRect(ctx, lx - cs * 0.11, ly - cs * 0.14, cs * 0.22, cs * 0.3, 4);
  ctx.fill();
  ctx.strokeStyle = '#8a5a10';
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(lx, ly + cs * 0.01, cs * 0.06, 0, Math.PI * 2); ctx.fill();
}

function drawCompass(ctx, run, cs, ox, oy, nowMs) {
  if (run.compassUntil <= nowMs) return;
  const px = ox + (run.player.px + 0.5) * cs;
  const py = oy + (run.player.py + 0.5) * cs;
  const angle = Math.atan2(run.exit.y - run.player.py, run.exit.x - run.player.px);
  const fade = Math.min(1, (run.compassUntil - nowMs) / 500);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(cs * 1.5, 0);
  ctx.lineTo(cs * 0.8, -cs * 0.3);
  ctx.lineTo(cs * 0.95, 0);
  ctx.lineTo(cs * 0.8, cs * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.moveTo(cs * 1.6, 0); ctx.lineTo(cs * 3.1, 0); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  text(ctx, 'COMPASS PULSE', px, py - cs * 1.15, 16, '#ffd166', 'center');
}

function drawParticles(ctx, run, cs, ox, oy, nowMs) {
  run.particles = run.particles.filter((p) => nowMs - p.born < p.life);
  for (const p of run.particles) {
    const age = (nowMs - p.born) / 1000;
    const x = ox + (p.x + p.vx * age) * cs;
    const y = oy + (p.y + p.vy * age + age * age * 1.6) * cs;
    ctx.globalAlpha = Math.max(0, 1 - (nowMs - p.born) / p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(x, y, Math.max(2, cs * 0.06), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPanel(ctx, run, nowMs) {
  const pal = run.level.palette;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.strokeStyle = pal.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, '✦ THE CHART ✦', PANEL.x + PANEL.w / 2, PANEL.y + 30, 24, pal.accent, 'center');
  text(ctx, 'your map fills as you walk', PANEL.x + PANEL.w / 2, PANEL.y + 56, 15, pal.dim, 'center', 400);
  drawMinimap(ctx, run, nowMs);

  const legendY = PANEL.y + 392;
  const legend = [
    ['●', '#ffd166', 'you, with the lantern'],
    ['◆', '#ffd166', `brass key (${run.keysHeld}/${run.keys.length} held)`],
    ['⬢', pal.exit, run.keysHeld >= run.keys.length ? 'EXIT gate — OPEN!' : 'EXIT gate — locked'],
    ['✕', '#ffffff', 'your chalk marks'],
    ['✿', pal.danger, 'thorn mire (costs oil)'],
  ];
  legend.forEach(([glyph, colour, label], i) => {
    text(ctx, glyph, PANEL.x + 34, legendY + i * 27, 19, colour, 'center');
    text(ctx, label, PANEL.x + 58, legendY + i * 27, 17, pal.ink, 'left', 400);
  });

  const objY = PANEL.y + 548;
  roundRect(ctx, PANEL.x + 16, objY, PANEL.w - 32, 96, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fill();
  text(ctx, 'OBJECTIVE', PANEL.x + PANEL.w / 2, objY + 20, 15, pal.dim, 'center');
  const objective = run.keysHeld >= run.keys.length
    ? 'The gate is open. Run for the green light!'
    : `Find ${run.keys.length - run.keysHeld} more brass key(s), then reach the EXIT gate.`;
  wrapText(ctx, objective, PANEL.x + PANEL.w / 2, objY + 52, PANEL.w - 56, 21, pal.ink);
  void nowMs;
}

function wrapText(ctx, str, cx, y, maxW, size, colour) {
  ctx.font = `400 ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, cx, y + (i - (lines.length - 1) / 2) * (size + 5), size, colour, 'center', 400));
}

function drawMinimap(ctx, run, nowMs) {
  const pal = run.level.palette;
  const boxW = PANEL.w - 40, boxH = 272;
  const cs = Math.min(boxW / run.maze.cols, boxH / run.maze.rows);
  const ox = PANEL.x + (PANEL.w - cs * run.maze.cols) / 2;
  const oy = PANEL.y + 76 + (boxH - cs * run.maze.rows) / 2;

  roundRect(ctx, ox - 8, oy - 8, cs * run.maze.cols + 16, cs * run.maze.rows + 16, 10);
  ctx.fillStyle = '#e8dcc0';
  ctx.fill();
  ctx.strokeStyle = '#a68d5a';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (const cell of run.maze.cells) {
    const explored = run.explored.has(cellIndex(run.maze, cell.x, cell.y));
    ctx.fillStyle = explored ? '#c9e4c5' : '#d9cba6';
    ctx.fillRect(ox + cell.x * cs, oy + cell.y * cs, cs, cs);
    if (!explored) continue;
    ctx.strokeStyle = '#4a5d43';
    ctx.lineWidth = Math.max(1.4, cs * 0.16);
    ctx.beginPath();
    const x0 = ox + cell.x * cs, y0 = oy + cell.y * cs;
    if (cell.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
    if (cell.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
    if (cell.y === run.maze.rows - 1 && cell.walls.s) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
    if (cell.x === run.maze.cols - 1 && cell.walls.e) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
    ctx.stroke();
  }

  for (const i of run.chalk) {
    const x = i % run.maze.cols, y = Math.floor(i / run.maze.cols);
    text(ctx, '✕', ox + (x + 0.5) * cs, oy + (y + 0.5) * cs, Math.max(10, cs * 0.9), '#8a4a2a', 'center');
  }
  for (const key of run.keys) {
    if (key.taken || !run.explored.has(cellIndex(run.maze, key.x, key.y))) continue;
    drawKeyIcon(ctx, ox + (key.x + 0.5) * cs, oy + (key.y + 0.5) * cs, cs * 0.42, '#b8860b');
  }
  if (run.explored.has(cellIndex(run.maze, run.exit.x, run.exit.y))) {
    const ex = ox + (run.exit.x + 0.5) * cs, ey = oy + (run.exit.y + 0.5) * cs;
    ctx.fillStyle = '#1d7a3d';
    ctx.beginPath(); ctx.arc(ex, ey, cs * 0.52, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'EXIT', ex, ey, Math.max(8, cs * 0.52), '#ffffff', 'center');
  }
  const px = ox + (run.player.px + 0.5) * cs, py = oy + (run.player.py + 0.5) * cs;
  const pulse = 1 + Math.sin(nowMs / 260) * 0.18;
  ctx.fillStyle = 'rgba(242,193,78,0.45)';
  ctx.beginPath(); ctx.arc(px, py, cs * 0.72 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d98a06';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.5, cs * 0.34), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff8e0';
  ctx.lineWidth = 2;
  ctx.stroke();
  void pal;
}

function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function overlayCard(ctx, run, w, h) {
  const pal = run.level.palette;
  ctx.fillStyle = 'rgba(5,10,10,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  return { x, y, w, h };
}

export function drawButton(ctx, run, x, y, w, h, label, primary = true) {
  const pal = run.level.palette;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = primary ? pal.accent : 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 23, primary ? '#241703' : pal.ink, 'center');
  return { x, y, w, h, label };
}

function drawStartScreen(ctx, run, nowMs) {
  const pal = run.level.palette;
  const card = overlayCard(ctx, run, 860, 700);
  const cx = VIEW.width / 2;
  text(ctx, '✦ ✦ ✦', cx, card.y + 52, 22, pal.accent, 'center');
  text(ctx, 'THE LANTERN', cx, card.y + 104, 64, pal.ink, 'center');
  text(ctx, 'CARTOGRAPHER', cx, card.y + 168, 64, pal.accent, 'center');
  wrapText(ctx,
    'Chart three labyrinths by lantern light. Find the brass keys, mark the dead ends in chalk, and reach the glowing EXIT gate before your oil runs thin.',
    cx, card.y + 228, 720, 21, pal.dim);

  const levels = ['I · The Dusk Garden — 1 key', 'II · The Flooded Crypt — 2 keys, thorn mire', 'III · The Shifting Hedge — the walls breathe'];
  levels.forEach((line, i) => text(ctx, line, cx, card.y + 282 + i * 30, 20, pal.ink, 'center', 400));

  CONTROLS.forEach(([key, what], i) => {
    const y = card.y + 392 + i * 27;
    text(ctx, key, cx - 30, y, 18, pal.accent, 'right');
    text(ctx, what, cx + 6, y, 18, pal.dim, 'left', 400);
  });
  void nowMs;
}

function drawIntroCard(ctx, run) {
  const pal = run.level.palette;
  const card = overlayCard(ctx, run, 760, 330);
  const cx = VIEW.width / 2;
  text(ctx, run.level.depth, cx, card.y + 66, 22, pal.accent, 'center');
  text(ctx, run.level.name, cx, card.y + 122, 48, pal.ink, 'center');
  wrapText(ctx, run.level.reason, cx, card.y + 182, 640, 22, pal.dim);
  text(ctx, `${run.keys.length} brass key(s) · par ${formatClock(run.level.parSeconds * 1000)} · oil drains as you walk`,
    cx, card.y + 238, 19, pal.ink, 'center', 400);
}

function drawWinScreen(ctx, run, nowMs) {
  const pal = run.level.palette;
  const card = overlayCard(ctx, run, 820, 600);
  const cx = VIEW.width / 2;
  text(ctx, '✦ THE GATE SWINGS OPEN ✦', cx, card.y + 58, 22, pal.exit, 'center');
  text(ctx, 'YOU FOUND', cx, card.y + 118, 58, pal.ink, 'center');
  text(ctx, 'THE WAY OUT!', cx, card.y + 180, 58, pal.accent, 'center');

  const stars = starRating(run);
  for (let i = 0; i < 3; i++) {
    text(ctx, i < stars ? '★' : '☆', cx + (i - 1) * 74, card.y + 248, 58,
      i < stars ? '#ffd166' : 'rgba(255,255,255,0.3)', 'center');
  }

  const rows = [
    ['TIME', formatClock(run.elapsedMs)],
    ['STEPS', String(run.steps)],
    ['DEAD ENDS', String(run.deadEnds)],
    ['CHARTED', `${exploredPercent(run)}% of the maze`],
    ['OIL LEFT', `${Math.round(run.oil)}`],
    ['SCORE', scoreRun(run).toLocaleString('en-US')],
  ];
  rows.forEach(([label, value], i) => {
    const y = card.y + 312 + i * 40;
    text(ctx, label, cx - 24, y, 21, pal.dim, 'right');
    text(ctx, value, cx + 24, y, 27, pal.ink, 'left');
  });
  void nowMs;
}
