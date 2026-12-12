// Ball physics: tilt gravity, rolling friction, wall bounce with squash,
// turnstile shoves, portals, pits, sentries and pickups. stepBall mutates the
// run state and returns event names ('thock', 'gear', 'portal', ...) so main
// can play sounds and spawn particles without physics knowing about either.

import { PHYSICS, clamp } from './config.js';
import { cellAt, cellCenter } from './levels.js';

export function sentryPosition(level, sentry) {
  const a = cellCenter(level, sentry.x1, sentry.y1);
  const b = cellCenter(level, sentry.x2, sentry.y2);
  return { x: a.x + (b.x - a.x) * sentry.t, y: a.y + (b.y - a.y) * sentry.t };
}

export function stepSentries(level, dt) {
  for (const sentry of level.sentries) {
    sentry.t += sentry.dir * sentry.speed * dt;
    if (sentry.t > 1) { sentry.t = 1; sentry.dir = -1; }
    if (sentry.t < 0) { sentry.t = 0; sentry.dir = 1; }
  }
}

function collideWalls(level, ball, events) {
  const cell = level.cell;
  const home = cellAt(level, ball.x, ball.y);
  for (let gy = home.y - 1; gy <= home.y + 1; gy++) {
    for (let gx = home.x - 1; gx <= home.x + 1; gx++) {
      if (gx < 0 || gy < 0 || gx >= level.cols || gy >= level.rows) continue;
      if (!level.wall[gy][gx]) continue;
      const left = level.originX + gx * cell, top = level.originY + gy * cell;
      const nearX = clamp(ball.x, left, left + cell);
      const nearY = clamp(ball.y, top, top + cell);
      let dx = ball.x - nearX, dy = ball.y - nearY;
      const d2 = dx * dx + dy * dy;
      if (d2 >= ball.r * ball.r) continue;
      if (d2 === 0) { dx = ball.x - (left + cell / 2); dy = ball.y - (top + cell / 2); }
      const d = Math.hypot(dx, dy) || 0.001;
      const nx = dx / d, ny = dy / d;
      ball.x = nearX + nx * ball.r;
      ball.y = nearY + ny * ball.r;
      const into = ball.vx * nx + ball.vy * ny;
      if (into < 0) {
        ball.vx -= (1 + PHYSICS.bounce) * into * nx;
        ball.vy -= (1 + PHYSICS.bounce) * into * ny;
        if (-into > 130) {
          ball.squash = Math.min(0.45, -into / 900);
          ball.squashAngle = Math.atan2(ny, nx);
          events.push({ type: 'thock', x: nearX, y: nearY, power: -into, nx, ny });
        }
      }
    }
  }
}

function collideTurnstiles(level, ball, events, dt) {
  for (const gate of level.turnstiles) {
    gate.hitCooldown = Math.max(0, (gate.hitCooldown || 0) - dt);
    const pivot = cellCenter(level, gate.x, gate.y);
    const half = level.cell * 0.85;
    const ex = Math.cos(gate.angle) * half, ey = Math.sin(gate.angle) * half;
    // Closest point on the bar segment to the ball.
    const abx = ex * 2, aby = ey * 2;
    const t = clamp(((ball.x - (pivot.x - ex)) * abx + (ball.y - (pivot.y - ey)) * aby) /
      (abx * abx + aby * aby), 0, 1);
    const nearX = pivot.x - ex + abx * t, nearY = pivot.y - ey + aby * t;
    let dx = ball.x - nearX, dy = ball.y - nearY;
    const barR = level.cell * 0.13;
    const d = Math.hypot(dx, dy);
    if (d >= ball.r + barR || d === 0) continue;
    dx /= d; dy /= d;
    ball.x = nearX + dx * (ball.r + barR);
    ball.y = nearY + dy * (ball.r + barR);
    // The bar is moving: hand the ball some of its sweep velocity.
    const omega = (Math.PI * 2 / gate.period) * gate.dir;
    const sweepX = -Math.sin(gate.angle) * omega * (t - 0.5) * half * 2;
    const sweepY = Math.cos(gate.angle) * omega * (t - 0.5) * half * 2;
    if (gate.hitCooldown === 0) {
      ball.vx = ball.vx * 0.4 + sweepX * 0.9 + dx * 90;
      ball.vy = ball.vy * 0.4 + sweepY * 0.9 + dy * 90;
      ball.squash = Math.max(ball.squash, 0.22);
      ball.squashAngle = Math.atan2(dy, dx);
      gate.hitCooldown = 0.4;
      events.push({ type: 'turnstile', x: nearX, y: nearY });
    }
  }
}

function nearCellCenter(level, ball, cx, cy, radiusCells) {
  const c = cellCenter(level, cx, cy);
  const rr = level.cell * radiusCells;
  return (ball.x - c.x) ** 2 + (ball.y - c.y) ** 2 < rr * rr;
}

export function stepBall(state, dt) {
  const { level, ball } = state;
  const events = [];
  const home = cellAt(level, ball.x, ball.y);

  // Tilt gravity: the whole vault leans, the ball obeys.
  ball.vx += state.tilt.x * PHYSICS.gravity * dt;
  ball.vy += state.tilt.y * PHYSICS.gravity * dt;

  const onBrake = level.brakes.some((b) => b.x === home.x && b.y === home.y);
  const drag = onBrake ? PHYSICS.brakeDrag : PHYSICS.dragPerSecond;
  const keep = Math.exp(-drag * dt);
  ball.vx *= keep; ball.vy *= keep;
  if (onBrake && Math.hypot(ball.vx, ball.vy) > 60) {
    events.push({ type: 'brake', x: ball.x, y: ball.y });
  }

  let onBoost = null;
  for (const boost of level.boosts) {
    if (boost.x === home.x && boost.y === home.y) {
      onBoost = boost;
      ball.vx += boost.dir[0] * PHYSICS.boostAccel * dt;
      ball.vy += boost.dir[1] * PHYSICS.boostAccel * dt;
      const along = ball.vx * boost.dir[0] + ball.vy * boost.dir[1];
      if (state.boostCell !== `${boost.x},${boost.y}` && along > -60) {
        // Entry impulse: the strip flings a willing ball, then lets go. A
        // ball rolling against the arrow is never gated by it.
        ball.vx += boost.dir[0] * 300;
        ball.vy += boost.dir[1] * 300;
        events.push({ type: 'boost', x: ball.x, y: ball.y, dir: boost.dir });
      }
    }
  }
  state.boostCell = onBoost ? `${onBoost.x},${onBoost.y}` : null;

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PHYSICS.maxSpeed) {
    ball.vx *= PHYSICS.maxSpeed / speed;
    ball.vy *= PHYSICS.maxSpeed / speed;
  }

  // Sub-step so a fast ball never tunnels through a wall corner.
  const steps = Math.max(1, Math.ceil((speed * dt) / (level.cell * 0.3)));
  for (let i = 0; i < steps; i++) {
    ball.x += (ball.vx * dt) / steps;
    ball.y += (ball.vy * dt) / steps;
    collideWalls(level, ball, events);
    collideTurnstiles(level, ball, events, dt / steps);
  }
  ball.spin += (speed * dt) / Math.max(6, ball.r);
  ball.squash *= Math.exp(-9 * dt);

  state.portalCooldown = Math.max(0, state.portalCooldown - dt);
  if (state.portalCooldown === 0) {
    for (const portal of level.portals) {
      if (!nearCellCenter(level, ball, portal.x, portal.y, 0.34)) continue;
      const twin = level.portals[portal.pair];
      const dest = cellCenter(level, twin.x, twin.y);
      events.push({ type: 'portal', x: ball.x, y: ball.y, hue: portal.hue });
      // Land a step past the twin ring, still rolling the same way, so the
      // exit portal never instantly swallows the ball back.
      const speed = Math.hypot(ball.vx, ball.vy) || 1;
      ball.x = dest.x + (ball.vx / speed) * level.cell * 0.42;
      ball.y = dest.y + (ball.vy / speed) * level.cell * 0.42;
      state.portalCooldown = PHYSICS.portalCooldown;
      events.push({ type: 'portalOut', x: ball.x, y: ball.y, hue: twin.hue });
      break;
    }
  }

  for (const gear of level.gears) {
    if (gear.taken) continue;
    gear.spin += dt * 2.2;
    if (nearCellCenter(level, ball, gear.x, gear.y, 0.42)) {
      gear.taken = true;
      state.gearsHeld++;
      const c = cellCenter(level, gear.x, gear.y);
      events.push({ type: 'gear', x: c.x, y: c.y, held: state.gearsHeld });
      if (state.gearsHeld >= level.gears.length) events.push({ type: 'unlocked', x: c.x, y: c.y });
    }
  }

  for (const point of level.checkpoints) {
    if (!point.lit && nearCellCenter(level, ball, point.x, point.y, 0.45)) {
      point.lit = true;
      state.checkpoint = { x: point.x, y: point.y };
      const c = cellCenter(level, point.x, point.y);
      events.push({ type: 'checkpoint', x: c.x, y: c.y });
    }
  }

  for (const pit of level.pits) {
    if (nearCellCenter(level, ball, pit.x, pit.y, 0.27)) {
      events.push({ type: 'pit', x: ball.x, y: ball.y });
      return events;
    }
  }

  for (const sentry of level.sentries) {
    const pos = sentryPosition(level, sentry);
    const rr = ball.r + level.cell * 0.3;
    if ((ball.x - pos.x) ** 2 + (ball.y - pos.y) ** 2 < rr * rr) {
      events.push({ type: 'sentry', x: ball.x, y: ball.y });
      return events;
    }
  }

  if (state.gearsHeld >= level.gears.length &&
      nearCellCenter(level, ball, level.exit.x, level.exit.y, 0.4)) {
    events.push({ type: 'exit', x: ball.x, y: ball.y });
  }
  return events;
}

export function resetBallToCheckpoint(state) {
  const spot = cellCenter(state.level, state.checkpoint.x, state.checkpoint.y);
  state.ball.x = spot.x; state.ball.y = spot.y;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.squash = 0;
  state.trail.length = 0;
}
