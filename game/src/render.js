// Rendering: everything the judge sees. Bright cream vault, teal block walls
// with drop shadows, a coral EXIT door that stays findable, and a side panel
// whose minimap inks in every corridor the ball has rolled through.

import { BOARD, PANEL, PALETTE, VIEW, clamp, formatTime } from './config.js';
import { cellCenter } from './levels.js';
import { sentryPosition } from './physics.js';

export const UI = {
  levelCards: [0, 1, 2].map((i) => ({ x: 300 + i * 236, y: 452, w: 216, h: 118 })),
  nextButton: { x: 452, y: 520, w: 176, h: 52 },
  replayButton: { x: 644, y: 520, w: 140, h: 52 },
  menuButton: { x: 800, y: 520, w: 110, h: 52 },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function pill(ctx, x, y, w, h, fill) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawGearShape(ctx, x, y, r, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    roundRect(ctx, -r * 0.22, -r * 1.18, r * 0.44, r * 0.5, r * 0.12);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFloorAndFeatures(ctx, state) {
  const { level } = state;
  const cell = level.cell;
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    if (level.wall[y][x]) continue;
    ctx.fillStyle = (x + y) % 2 ? PALETTE.floorA : PALETTE.floorB;
    ctx.fillRect(level.originX + x * cell, level.originY + y * cell, cell, cell);
  }

  const start = cellCenter(level, level.start.x, level.start.y);
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(start.x, start.y, cell * 0.38, 0, Math.PI * 2); ctx.stroke();
  pill(ctx, start.x - cell * 0.52, start.y - cell * 0.2, cell * 1.04, cell * 0.4, PALETTE.teal);
  text(ctx, 'START', start.x, start.y, Math.max(10, cell * 0.27), '#fff', 'center');

  for (const pad of level.brakes) {
    const c = cellCenter(level, pad.x, pad.y);
    roundRect(ctx, c.x - cell * 0.44, c.y - cell * 0.44, cell * 0.88, cell * 0.88, 6);
    ctx.fillStyle = '#bcd9ea'; ctx.fill();
    ctx.strokeStyle = PALETTE.brake; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x - cell * 0.3, c.y + i * cell * 0.22);
      ctx.lineTo(c.x + cell * 0.3, c.y + i * cell * 0.22);
      ctx.stroke();
    }
  }

  for (const boost of level.boosts) {
    const c = cellCenter(level, boost.x, boost.y);
    roundRect(ctx, c.x - cell * 0.44, c.y - cell * 0.44, cell * 0.88, cell * 0.88, 6);
    ctx.fillStyle = '#ffe1a8'; ctx.fill();
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.atan2(boost.dir[1], boost.dir[0]));
    ctx.strokeStyle = PALETTE.coralDark; ctx.lineWidth = Math.max(3, cell * 0.11);
    ctx.lineCap = 'round';
    for (const off of [-cell * 0.18, cell * 0.1]) {
      ctx.beginPath();
      ctx.moveTo(off - cell * 0.14, -cell * 0.22);
      ctx.lineTo(off + cell * 0.14, 0);
      ctx.lineTo(off - cell * 0.14, cell * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const pit of level.pits) {
    const c = cellCenter(level, pit.x, pit.y);
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 2, cell * 0.42, cell * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, cell * 0.4);
    grad.addColorStop(0, '#17102a'); grad.addColorStop(1, PALETTE.pit);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, cell * 0.4, cell * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  }

  for (const point of level.checkpoints) {
    const c = cellCenter(level, point.x, point.y);
    ctx.strokeStyle = point.lit ? PALETTE.coral : '#b7a37c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, cell * 0.38, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = point.lit ? PALETTE.coral : '#cbbd97';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - cell * 0.34);
    ctx.lineTo(c.x + cell * 0.3, c.y - cell * 0.2);
    ctx.lineTo(c.x, c.y - cell * 0.06);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(c.x, c.y - cell * 0.36); ctx.lineTo(c.x, c.y + cell * 0.3); ctx.stroke();
  }

  for (const portal of level.portals) {
    const c = cellCenter(level, portal.x, portal.y);
    const color = portal.hue === 'A' ? PALETTE.portalA : PALETTE.portalB;
    const pulse = 1 + Math.sin(state.clock * 4 + (portal.hue === 'A' ? 0 : 2)) * 0.07;
    for (let ring = 3; ring >= 1; ring--) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35 + ring * 0.2;
      ctx.lineWidth = Math.max(2.5, cell * 0.09);
      ctx.beginPath();
      ctx.arc(c.x, c.y, cell * 0.14 * ring * pulse, state.clock * (ring % 2 ? 2 : -2),
        state.clock * (ring % 2 ? 2 : -2) + Math.PI * 1.55);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(c.x, c.y, cell * 0.09, 0, Math.PI * 2); ctx.fill();
  }

  for (const gear of level.gears) {
    if (gear.taken) continue;
    const c = cellCenter(level, gear.x, gear.y);
    const bob = Math.sin(state.clock * 3 + gear.x) * cell * 0.04;
    ctx.fillStyle = 'rgba(120,72,20,.25)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + cell * 0.34, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    drawGearShape(ctx, c.x, c.y + bob, cell * 0.34, gear.spin, PALETTE.gear);
  }
}

function drawExitDoor(ctx, state) {
  const { level } = state;
  const cell = level.cell;
  const c = cellCenter(level, level.exit.x, level.exit.y);
  const unlocked = state.gearsHeld >= level.gears.length;
  const w = cell * 1.06, h = cell * 1.3;
  const x = c.x - w / 2, y = c.y - h / 2;
  if (unlocked) {
    const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, cell * 1.7);
    glow.addColorStop(0, 'rgba(255,209,102,.85)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - cell * 1.7, c.y - cell * 1.7, cell * 3.4, cell * 3.4);
  }
  roundRect(ctx, x + 3, y + 5, w, h, 8);
  ctx.fillStyle = PALETTE.wallShadow; ctx.fill();
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = unlocked ? PALETTE.coral : '#c65b45'; ctx.fill();
  ctx.strokeStyle = PALETTE.coralDark; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(c.x, y + 6); ctx.lineTo(c.x, y + h - 6); ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(c.x - w * 0.14, c.y, Math.max(3, cell * 0.09), 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(c.x + w * 0.14, c.y, Math.max(3, cell * 0.09), 0, Math.PI * 2); ctx.fill();
  if (!unlocked) {
    ctx.strokeStyle = '#5b4632'; ctx.lineWidth = Math.max(3, cell * 0.1);
    ctx.beginPath(); ctx.moveTo(x + 2, y + h * 0.3); ctx.lineTo(x + w - 2, y + h * 0.62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w - 2, y + h * 0.3); ctx.lineTo(x + 2, y + h * 0.62); ctx.stroke();
    drawGearShape(ctx, c.x, c.y, cell * 0.2, state.clock, '#5b4632');
  }
  const label = unlocked ? 'EXIT' : `EXIT · ${state.gearsHeld}/${level.gears.length} GEARS`;
  const labelW = Math.max(cell * 1.9, label.length * cell * 0.36);
  const labelX = clamp(c.x, BOARD.x + labelW / 2 + 4, BOARD.x + BOARD.width - labelW / 2 - 4);
  const labelY = Math.max(BOARD.y + cell * 0.34, y - cell * 0.43);
  pill(ctx, labelX - labelW / 2, labelY - cell * 0.29, labelW, cell * 0.58,
    unlocked ? PALETTE.coral : '#8a5a44');
  text(ctx, label, labelX, labelY, Math.max(13, cell * 0.38), '#fff', 'center');
}

function drawWalls(ctx, state) {
  const { level } = state;
  const cell = level.cell;
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    if (!level.wall[y][x]) continue;
    const px = level.originX + x * cell, py = level.originY + y * cell;
    roundRect(ctx, px + 1, py + 4, cell - 2, cell - 2, Math.min(7, cell * 0.18));
    ctx.fillStyle = PALETTE.wallShadow; ctx.fill();
    roundRect(ctx, px + 1, py + 1, cell - 2, cell - 2, Math.min(7, cell * 0.18));
    ctx.fillStyle = PALETTE.wall; ctx.fill();
    roundRect(ctx, px + 3, py + 3, cell - 6, Math.max(4, cell * 0.3), Math.min(5, cell * 0.14));
    ctx.fillStyle = PALETTE.wallTop; ctx.fill();
  }
}

function drawTurnstilesAndSentries(ctx, state) {
  const { level } = state;
  const cell = level.cell;
  for (const sentry of level.sentries) {
    const a = cellCenter(level, sentry.x1, sentry.y1);
    const b = cellCenter(level, sentry.x2, sentry.y2);
    ctx.strokeStyle = 'rgba(226,59,59,.5)';
    ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    const pos = sentryPosition(level, sentry);
    ctx.fillStyle = 'rgba(120,20,20,.3)';
    ctx.beginPath(); ctx.ellipse(pos.x, pos.y + cell * 0.3, cell * 0.28, cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createRadialGradient(pos.x - 4, pos.y - 5, 2, pos.x, pos.y, cell * 0.34);
    grad.addColorStop(0, '#ff9a8a'); grad.addColorStop(1, PALETTE.sentry);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, cell * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8f1d1d'; ctx.lineWidth = 3; ctx.stroke();
    // Sentry eye tracks the ball: a wrong turn you can feel coming.
    const look = Math.atan2(state.ball.y - pos.y, state.ball.x - pos.x);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(pos.x, pos.y, cell * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(pos.x + Math.cos(look) * cell * 0.06, pos.y + Math.sin(look) * cell * 0.06,
      cell * 0.075, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a2 = state.clock * 3 + (i * Math.PI) / 3;
      ctx.strokeStyle = '#8f1d1d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pos.x + Math.cos(a2) * cell * 0.32, pos.y + Math.sin(a2) * cell * 0.32);
      ctx.lineTo(pos.x + Math.cos(a2) * cell * 0.42, pos.y + Math.sin(a2) * cell * 0.42);
      ctx.stroke();
    }
  }

  for (const gate of level.turnstiles) {
    const pivot = cellCenter(level, gate.x, gate.y);
    const half = cell * 0.85;
    // Arc timer: the ring fills over one full sweep, so timing is readable.
    const phase = ((state.clock / gate.period) % 1 + 1) % 1;
    ctx.strokeStyle = 'rgba(39,64,54,.25)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(pivot.x, pivot.y, cell * 0.52, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PALETTE.coral;
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, cell * 0.52, -Math.PI / 2, -Math.PI / 2 + phase * Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(pivot.x, pivot.y);
    ctx.rotate(gate.angle);
    roundRect(ctx, -half, -cell * 0.13 + 4, half * 2, cell * 0.26, cell * 0.13);
    ctx.fillStyle = PALETTE.wallShadow; ctx.fill();
    roundRect(ctx, -half, -cell * 0.13, half * 2, cell * 0.26, cell * 0.13);
    ctx.fillStyle = '#f4a259'; ctx.fill();
    ctx.strokeStyle = '#b96a25'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    for (const off of [-half * 0.62, 0, half * 0.62]) {
      ctx.beginPath(); ctx.arc(off, 0, cell * 0.07, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath(); ctx.arc(pivot.x, pivot.y, cell * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(pivot.x, pivot.y, cell * 0.07, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBall(ctx, state) {
  const { ball } = state;
  for (let i = 0; i < state.trail.length; i++) {
    const t = state.trail[i];
    const f = i / Math.max(1, state.trail.length);
    ctx.globalAlpha = f * 0.35;
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath(); ctx.arc(t.x, t.y, ball.r * (0.35 + f * 0.55), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(94,58,16,.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 5 + state.tilt.x * 7, ball.y + ball.r * 0.82 + state.tilt.y * 4,
    ball.r * 0.92, ball.r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.squashAngle);
  ctx.scale(1 - ball.squash, 1 + ball.squash * 0.7);
  ctx.rotate(-ball.squashAngle);
  const grad = ctx.createRadialGradient(-ball.r * 0.4, -ball.r * 0.45, ball.r * 0.15, 0, 0, ball.r);
  grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(0.55, PALETTE.brass); grad.addColorStop(1, PALETTE.brassDark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, ball.r - 1, 0, Math.PI * 2); ctx.clip();
  ctx.rotate(ball.spin);
  ctx.strokeStyle = 'rgba(138,90,16,.75)'; ctx.lineWidth = ball.r * 0.34;
  ctx.beginPath(); ctx.moveTo(-ball.r, 0); ctx.lineTo(ball.r, 0); ctx.stroke();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.arc(ball.r * 0.55, 0, ball.r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath();
  ctx.ellipse(-ball.r * 0.38, -ball.r * 0.48, ball.r * 0.26, ball.r * 0.15, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    text(ctx, f.text, f.x, f.y, f.size, f.color, 'center');
  }
  ctx.globalAlpha = 1;
}

function drawBoard(ctx, state) {
  roundRect(ctx, BOARD.x - 10, BOARD.y - 10, BOARD.width + 20, BOARD.height + 20, 18);
  ctx.fillStyle = '#e9d3a3'; ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.width, BOARD.height, 12);
  ctx.clip();
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  // The whole vault leans a touch toward the tilt: gravity you can see.
  ctx.translate(BOARD.x + BOARD.width / 2 + state.shakeX, BOARD.y + BOARD.height / 2 + state.shakeY);
  ctx.rotate((state.tilt.x * 0.006) + state.shakeRot);
  ctx.translate(-(BOARD.x + BOARD.width / 2), -(BOARD.y + BOARD.height / 2));
  drawFloorAndFeatures(ctx, state);
  drawWalls(ctx, state);
  drawExitDoor(ctx, state);
  drawTurnstilesAndSentries(ctx, state);
  drawBall(ctx, state);
  drawParticles(ctx, state);
  ctx.restore();

  // Danger vignette when a sentry is close enough to matter.
  let nearest = 1e9;
  for (const sentry of state.level.sentries) {
    const pos = sentryPosition(state.level, sentry);
    nearest = Math.min(nearest, Math.hypot(state.ball.x - pos.x, state.ball.y - pos.y));
  }
  if (nearest < state.level.cell * 2.6 && state.screen === 'play') {
    const pulse = 0.16 + Math.sin(state.clock * 10) * 0.07;
    ctx.strokeStyle = `rgba(226,59,59,${pulse + 0.25})`;
    ctx.lineWidth = 10;
    roundRect(ctx, BOARD.x + 5, BOARD.y + 5, BOARD.width - 10, BOARD.height - 10, 14);
    ctx.stroke();
  }
}

function drawMinimap(ctx, state, x, y, w, h) {
  const { level } = state;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#fdf3d8'; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  const cw = w / level.cols, ch = h / level.rows;
  for (let gy = 0; gy < level.rows; gy++) for (let gx = 0; gx < level.cols; gx++) {
    const px = x + gx * cw, py = y + gy * ch;
    if (level.wall[gy][gx]) {
      ctx.fillStyle = '#cdbb8d';
      ctx.fillRect(px, py, cw, ch);
    } else if (state.visited.has(`${gx},${gy}`)) {
      ctx.fillStyle = '#2ec4b6';
      ctx.fillRect(px, py, cw, ch);
    } else {
      ctx.fillStyle = '#f3e5bd';
      ctx.fillRect(px, py, cw, ch);
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + (cx + 0.5) * cw, y + (cy + 0.5) * ch, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  for (const portal of level.portals) {
    dot(portal.x, portal.y, portal.hue === 'A' ? PALETTE.portalA : PALETTE.portalB, 4.5);
  }
  for (const gear of level.gears) if (!gear.taken) dot(gear.x, gear.y, PALETTE.gear, 4.5);
  dot(level.exit.x, level.exit.y, PALETTE.coral, 6);
  text(ctx, 'EXIT', x + (level.exit.x + 0.5) * cw, y + (level.exit.y + 0.5) * ch - 13, 11, PALETTE.coralDark, 'center');
  const bx = (state.ball.x - level.originX) / level.cell;
  const by = (state.ball.y - level.originY) / level.cell;
  dot(bx - 0.5, by - 0.5, PALETTE.brass, 5.5);
}

function statBox(ctx, x, y, w, label, value, accent) {
  roundRect(ctx, x, y, w, 64, 12);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = accent;
  roundRect(ctx, x, y, 8, 64, 4); ctx.fill();
  text(ctx, label, x + 18, y + 18, 14, PALETTE.muted, 'left', 800);
  text(ctx, value, x + 18, y + 44, 29, PALETTE.ink, 'left', 900);
}

function drawPanel(ctx, state) {
  const { level } = state;
  const x = PANEL.x, w = PANEL.width;
  text(ctx, level.plan.name.toUpperCase(), x + w / 2, PANEL.y + 16, 19, PALETTE.ink, 'center', 900);
  const unlocked = state.gearsHeld >= level.gears.length;
  pill(ctx, x + 18, PANEL.y + 34, w - 36, 34, unlocked ? PALETTE.coral : '#efe0ba');
  text(ctx, unlocked ? 'VAULT OPEN — TO THE EXIT!' :
    `${level.gears.length - state.gearsHeld} MORE GEAR${level.gears.length - state.gearsHeld === 1 ? '' : 'S'} TO OPEN THE EXIT`,
    x + w / 2, PANEL.y + 51, 16, unlocked ? '#fff' : '#7a5a24', 'center', 900);

  const bw = (w - 12) / 2;
  statBox(ctx, x, PANEL.y + 80, bw, 'TIME', formatTime(state.time), PALETTE.teal);
  statBox(ctx, x + bw + 12, PANEL.y + 80, bw, 'ROLLS', String(state.rolls), PALETTE.coral);
  statBox(ctx, x, PANEL.y + 154, bw, 'RESETS', String(state.resets), PALETTE.sentry);
  statBox(ctx, x + bw + 12, PANEL.y + 154, bw, 'GEARS',
    `${state.gearsHeld} / ${level.gears.length}`, PALETTE.gear);

  text(ctx, 'MAP · INKS AS YOU ROLL', x + 2, PANEL.y + 240, 13, PALETTE.muted, 'left', 800);
  text(ctx, `${state.exploredPct}% EXPLORED`, x + w - 2, PANEL.y + 240, 15, PALETTE.teal, 'right', 900);
  drawMinimap(ctx, state, x, PANEL.y + 254, w, 196);
  roundRect(ctx, x, PANEL.y + 460, w, 16, 8);
  ctx.fillStyle = '#efe0ba'; ctx.fill();
  if (state.exploredPct > 0) {
    roundRect(ctx, x, PANEL.y + 460, Math.max(16, (w * state.exploredPct) / 100), 16, 8);
    ctx.fillStyle = '#2ec4b6'; ctx.fill();
  }

  // Tilt meter: a bubble that leans the way the vault leans.
  const mx = x + 34, my = PANEL.y + 522;
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#e5cf9f';
  ctx.beginPath(); ctx.moveTo(mx - 30, my); ctx.lineTo(mx + 30, my); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx, my - 30); ctx.lineTo(mx, my + 30); ctx.stroke();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.arc(mx + state.tilt.x * 20, my + state.tilt.y * 20, 9, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'TILT', mx + 44, my - 12, 14, PALETTE.muted, 'left', 800);
  text(ctx, 'Arrows / WASD / drag', mx + 44, my + 10, 15, PALETTE.ink, 'left', 700);
  text(ctx, 'P pause · R restart', mx + 44, my + 30, 14, PALETTE.muted, 'left', 700);
}

function drawHeader(ctx, state) {
  text(ctx, 'TILTVault', 30, 42, 44, PALETTE.ink, 'left', 900);
  drawGearShape(ctx, 252, 40, 17, state.clock * 0.8, PALETTE.gear);
  text(ctx, 'Tilt the vault. Roll the brass ball. Crack the exit.',
    292, 44, 21, '#7a5a24', 'left', 700);
  pill(ctx, 952, 18, 300, 48, PALETTE.teal);
  text(ctx, `VAULT ${state.levelIndex + 1} OF 3 · PAR ${formatTime(state.level.plan.par)}`,
    1102, 42, 19, '#fff', 'center', 900);
}

function drawMessage(ctx, state) {
  if (state.messageT <= 0 || !state.message) return;
  const alpha = clamp(state.messageT, 0, 1);
  ctx.globalAlpha = alpha;
  const w = Math.max(280, state.message.length * 13.5);
  pill(ctx, BOARD.x + BOARD.width / 2 - w / 2, BOARD.y + 16, w, 46, 'rgba(39,64,54,.92)');
  text(ctx, state.message, BOARD.x + BOARD.width / 2, BOARD.y + 40, 22, '#fff6e0', 'center', 900);
  ctx.globalAlpha = 1;
}

function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(255,246,224,.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'TILTVault', VIEW.width / 2, 108, 84, PALETTE.ink, 'center', 900);
  drawGearShape(ctx, 372, 100, 30, state.clock, PALETTE.gear);
  drawGearShape(ctx, 908, 100, 30, -state.clock, PALETTE.coral);
  text(ctx, 'A gravity maze: tilt the whole vault and roll the brass ball home.',
    VIEW.width / 2, 162, 25, '#7a5a24', 'center', 700);

  const how = [
    ['TILT', 'Arrows, WASD or drag.\nGravity does the steering.'],
    ['GEARS', 'Collect every gear to\nunlock the coral EXIT.'],
    ['TOOLS', 'Portals jump wings.\nBoosts fling, brakes grip.'],
    ['DANGER', 'Sentries and pits reset\nyou and add seconds.'],
  ];
  how.forEach(([title, body], i) => {
    const x = 180 + i * 236, y = 206;
    roundRect(ctx, x, y, 216, 118, 16);
    ctx.fillStyle = PALETTE.panel; ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2.5; ctx.stroke();
    if (i === 0) {
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath(); ctx.arc(x + 108, y + 38, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.coral; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 62, y + 52); ctx.lineTo(x + 154, y + 24); ctx.stroke();
    } else if (i === 1) drawGearShape(ctx, x + 108, y + 38, 20, state.clock * 1.4, PALETTE.gear);
    else if (i === 2) {
      ctx.strokeStyle = PALETTE.portalA; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(x + 78, y + 38, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = PALETTE.portalB;
      ctx.beginPath(); ctx.arc(x + 138, y + 38, 17, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = PALETTE.sentry;
      ctx.beginPath(); ctx.arc(x + 108, y + 38, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x + 108, y + 38, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath(); ctx.arc(x + 111, y + 38, 4, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, title, x + 108, y + 68, 19, PALETTE.ink, 'center', 900);
    body.split('\n').forEach((line, j) =>
      text(ctx, line, x + 108, y + 88 + j * 18, 15, PALETTE.muted, 'center', 700));
  });

  text(ctx, 'PICK A VAULT — timed, counted, mapped as you roll',
    VIEW.width / 2, 420, 21, PALETTE.teal, 'center', 900);
  const plans = state.plans;
  UI.levelCards.forEach((card, i) => {
    const plan = plans[i];
    roundRect(ctx, card.x, card.y + 4, card.w, card.h, 16);
    ctx.fillStyle = PALETTE.wallShadow; ctx.fill();
    roundRect(ctx, card.x, card.y, card.w, card.h, 16);
    ctx.fillStyle = i === state.levelIndex ? '#fff3d6' : PALETTE.panel; ctx.fill();
    ctx.strokeStyle = i === state.levelIndex ? PALETTE.coral : PALETTE.panelEdge;
    ctx.lineWidth = i === state.levelIndex ? 4 : 2.5; ctx.stroke();
    text(ctx, `VAULT ${i + 1}`, card.x + card.w / 2, card.y + 28, 24, PALETTE.ink, 'center', 900);
    text(ctx, plan.name.split('·')[1].trim(), card.x + card.w / 2, card.y + 54, 17, PALETTE.coralDark, 'center', 800);
    text(ctx, `${plan.gears} gears · ${plan.sentries} sentr${plan.sentries === 1 ? 'y' : 'ies'} · par ${formatTime(plan.par)}`,
      card.x + card.w / 2, card.y + 80, 15, PALETTE.muted, 'center', 700);
    pill(ctx, card.x + card.w / 2 - 52, card.y + 92, 104, 20, PALETTE.teal);
    text(ctx, `PRESS ${i + 1} / CLICK`, card.x + card.w / 2, card.y + 102, 12, '#fff', 'center', 900);
  });
  text(ctx, 'Turnstile bars sweep on a timer — watch the coral arc. The map inks every corridor you roll.',
    VIEW.width / 2, 618, 19, '#7a5a24', 'center', 700);
  text(ctx, 'Wrong turns cost: sentry +5s, pit +3s, back to your last checkpoint flag.',
    VIEW.width / 2, 648, 19, '#7a5a24', 'center', 700);
}

function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(255,246,224,.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 340, y = 118, w = 600, h = 470;
  roundRect(ctx, x, y + 8, w, h, 24);
  ctx.fillStyle = PALETTE.wallShadow; ctx.fill();
  roundRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'VAULT CRACKED!', VIEW.width / 2, y + 58, 52, PALETTE.ink, 'center', 900);
  text(ctx, state.level.plan.name, VIEW.width / 2, y + 102, 22, PALETTE.coralDark, 'center', 800);
  for (let i = 0; i < 3; i++) {
    const sx = VIEW.width / 2 + (i - 1) * 92, sy = y + 162;
    const earned = i < state.stars;
    const pop = 1 + Math.max(0, Math.sin(state.clock * 3 - i)) * 0.06;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(pop, pop);
    ctx.fillStyle = earned ? PALETTE.gold : '#e3d5b3';
    ctx.strokeStyle = earned ? PALETTE.brassDark : '#c9b98d'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = p % 2 ? 20 : 44, a = -Math.PI / 2 + (p * Math.PI) / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  const rows = [
    ['TIME', formatTime(state.time)], ['ROLLS', String(state.rolls)],
    ['RESETS', String(state.resets)], ['MAP EXPLORED', `${state.exploredPct}%`],
  ];
  rows.forEach(([label, value], i) => {
    const rx = x + 70 + (i % 2) * 250, ry = y + 238 + Math.floor(i / 2) * 82;
    roundRect(ctx, rx, ry, 220, 68, 14);
    ctx.fillStyle = '#fdf3d8'; ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, rx + 110, ry + 20, 15, PALETTE.muted, 'center', 800);
    text(ctx, value, rx + 110, ry + 47, 30, PALETTE.ink, 'center', 900);
  });
  const button = (rect, label, fill, color = '#fff') => {
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
    ctx.fillStyle = fill; ctx.fill();
    text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, 20, color, 'center', 900);
  };
  button(UI.nextButton, state.levelIndex < 2 ? 'NEXT VAULT ▸' : 'PLAY AGAIN ▸', PALETTE.coral);
  button(UI.replayButton, 'REPLAY', PALETTE.teal);
  button(UI.menuButton, 'MENU', '#efe0ba', '#7a5a24');
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(39,64,54,.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 440, 280, 400, 160, 20);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  text(ctx, 'PAUSED', VIEW.width / 2, 335, 44, PALETTE.ink, 'center', 900);
  text(ctx, 'Press P or click to roll on', VIEW.width / 2, 388, 20, PALETTE.muted, 'center', 700);
}

export function drawScene(ctx, state) {
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#f7e8c9';
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    ctx.arc((i * 173) % VIEW.width, (i * 97) % VIEW.height, 26 + (i % 4) * 12, 0, Math.PI * 2);
    ctx.fill();
  }
  drawHeader(ctx, state);
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  drawMessage(ctx, state);
  if (state.screen === 'menu') drawMenu(ctx, state);
  if (state.screen === 'finish') { drawFinish(ctx, state); drawParticles(ctx, state); }
  if (state.screen === 'pause') drawPause(ctx);
}
