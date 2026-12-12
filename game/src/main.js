// TILTVault main: run state, the frame loop, and translating physics events
// into sound, particles, messages and score. Screens: menu (pick a vault),
// play, pause, finish (stars + confetti).

import { LEVEL_PLANS, PALETTE, PHYSICS, clamp } from './config.js';
import { buildLevel, cellAt, cellCenter } from './levels.js';
import { resetBallToCheckpoint, stepBall, stepSentries } from './physics.js';
import { createInput } from './input.js';
import { UI, drawScene } from './render.js';
import { sfx, wakeAudio } from './audio.js';

const LEVEL_SEEDS = [20261213, 777001, 424242];
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  screen: 'menu',
  plans: LEVEL_PLANS,
  levelIndex: 0,
  level: null,
  ball: { x: 0, y: 0, vx: 0, vy: 0, r: 12, spin: 0, squash: 0, squashAngle: 0 },
  tilt: { x: 0, y: 0 },
  time: 0, rolls: 0, resets: 0, gearsHeld: 0, stars: 0,
  visited: new Set(), exploredPct: 0,
  checkpoint: { x: 1, y: 1 },
  portalCooldown: 0,
  particles: [], floaters: [], trail: [],
  message: '', messageT: 0,
  clock: 0, shakeX: 0, shakeY: 0, shakeRot: 0, shake: 0,
  lastThock: 0,
};

function loadLevel(index) {
  state.levelIndex = index;
  state.level = buildLevel(LEVEL_PLANS[index], LEVEL_SEEDS[index]);
  state.ball.r = state.level.cell * PHYSICS.ballRadiusCells;
  state.checkpoint = { ...state.level.start };
  state.time = 0; state.rolls = 0; state.resets = 0; state.gearsHeld = 0;
  state.visited = new Set();
  state.particles = []; state.floaters = []; state.trail = [];
  state.portalCooldown = 0;
  resetBallToCheckpoint(state);
  inkAroundBall();
}

function inkAroundBall() {
  const { level } = state;
  const home = cellAt(level, state.ball.x, state.ball.y);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = home.x + dx, y = home.y + dy;
    if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) continue;
    if (!level.wall[y][x]) state.visited.add(`${x},${y}`);
  }
  state.exploredPct = Math.round((state.visited.size / level.floorCount) * 100);
}

function burst(x, y, color, count, speed, size = 4, shape = 'dot') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.55 + Math.random() * 0.5, maxLife: 1,
      size: size * (0.6 + Math.random() * 0.9), color, shape,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
    });
  }
}

function floater(text, x, y, color, size = 24) {
  state.floaters.push({ text, x, y, color, size, life: 1.25 });
}

function say(message) { state.message = message; state.messageT = 2.6; }

function handleEvent(event) {
  switch (event.type) {
    case 'thock':
      burst(event.x, event.y, '#ffd166', 7, 190, 3.5);
      if (state.clock - state.lastThock > 0.09) { sfx.thock(event.power); state.lastThock = state.clock; }
      if (event.power > 330) state.shake = Math.min(7, event.power / 70);
      break;
    case 'gear':
      burst(event.x, event.y, PALETTE.gold, 22, 240, 4.5);
      floater(`GEAR ${event.held}/${state.level.gears.length}`, event.x, event.y - 26, '#b97a17', 24);
      sfx.gear();
      break;
    case 'unlocked':
      say('ALL GEARS — THE EXIT IS OPEN!');
      sfx.unlocked();
      break;
    case 'portal':
      burst(event.x, event.y, event.hue === 'A' ? PALETTE.portalA : PALETTE.portalB, 20, 210, 4);
      sfx.portal();
      break;
    case 'portalOut':
      burst(event.x, event.y, event.hue === 'A' ? PALETTE.portalA : PALETTE.portalB, 20, 210, 4);
      floater('PORTAL!', event.x, event.y - 30, event.hue === 'A' ? PALETTE.portalA : PALETTE.portalB, 22);
      sfx.portalOut();
      break;
    case 'boost':
      burst(event.x, event.y, PALETTE.boost, 2, 90, 3.5);
      if (Math.random() < 0.25) sfx.boost();
      break;
    case 'brake':
      if (Math.random() < 0.3) burst(event.x, event.y, PALETTE.brake, 1, 50, 3);
      break;
    case 'turnstile':
      burst(event.x, event.y, '#f4a259', 8, 170, 3.5);
      sfx.turnstile();
      floater('TURNSTILE!', event.x, event.y - 28, '#b96a25', 20);
      break;
    case 'checkpoint':
      burst(event.x, event.y, PALETTE.coral, 16, 200, 4);
      floater('CHECKPOINT', event.x, event.y - 28, PALETTE.coralDark, 22);
      say('Checkpoint flag lit — resets land here now.');
      sfx.checkpoint();
      break;
    case 'pit':
      burst(event.x, event.y, PALETTE.pit, 18, 160, 4.5);
      state.resets++;
      state.time += PHYSICS.pitPenalty;
      floater(`PIT! +${PHYSICS.pitPenalty}s`, event.x, event.y - 30, PALETTE.pit, 26);
      say(`Down a pit — back to the checkpoint, +${PHYSICS.pitPenalty}s.`);
      sfx.pit();
      state.shake = 6;
      resetBallToCheckpoint(state);
      break;
    case 'sentry':
      burst(event.x, event.y, PALETTE.brass, 30, 300, 5, 'rect');
      burst(event.x, event.y, PALETTE.sentry, 16, 220, 4);
      state.resets++;
      state.time += PHYSICS.sentryPenalty;
      floater(`SHATTERED! +${PHYSICS.sentryPenalty}s`, event.x, event.y - 34, PALETTE.sentry, 27);
      say(`A sentry shattered the ball — +${PHYSICS.sentryPenalty}s, back to the checkpoint.`);
      sfx.shatter();
      state.shake = 9;
      resetBallToCheckpoint(state);
      break;
    case 'exit':
      finishLevel();
      break;
    default:
      break;
  }
}

function finishLevel() {
  state.screen = 'finish';
  const par = state.level.plan.par;
  state.stars = state.time <= par ? 3 : state.time <= par * 1.7 ? 2 : 1;
  if (state.resets >= 4 && state.stars > 1) state.stars--;
  sfx.finish();
  for (let i = 0; i < 130; i++) spawnConfetti(true);
}

const CONFETTI_COLORS = [PALETTE.coral, PALETTE.teal, PALETTE.gold, PALETTE.portalA, PALETTE.portalB];
function spawnConfetti(anywhere = false) {
  state.particles.push({
    x: 340 + Math.random() * 600,
    y: anywhere ? 90 + Math.random() * 420 : 84,
    vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 130,
    life: 2.6 + Math.random() * 1.6, maxLife: 4,
    size: 8 + Math.random() * 8,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    shape: 'rect', rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 10,
    confetti: true,
  });
}

function startLevel(index) {
  state.showcase = false;
  loadLevel(index);
  state.screen = 'play';
  say(`Collect ${state.level.gears.length} gears, then roll to the EXIT.`);
  sfx.click();
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

const input = createInput(canvas, {
  onFirstGesture: wakeAudio,
  onRoll() { if (state.screen === 'play') state.rolls++; },
  onPause() {
    if (state.screen === 'play') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'play';
  },
  onRestart() { if (state.screen === 'play' || state.screen === 'pause') startLevel(state.levelIndex); },
  onConfirm() {
    if (state.screen === 'menu') startLevel(state.levelIndex);
    else if (state.screen === 'finish') startLevel(Math.min(2, state.levelIndex + 1));
  },
  onPickLevel(index) { if (state.screen === 'menu') startLevel(index); },
  onClick(x, y) {
    if (state.screen === 'menu') {
      const picked = UI.levelCards.findIndex((card) => inside(card, x, y));
      if (picked >= 0) { startLevel(picked); return true; }
      return false;
    }
    if (state.screen === 'pause') { state.screen = 'play'; return true; }
    if (state.screen === 'finish') {
      if (inside(UI.nextButton, x, y)) {
        startLevel(state.levelIndex < 2 ? state.levelIndex + 1 : 0);
        return true;
      }
      if (inside(UI.replayButton, x, y)) { startLevel(state.levelIndex); return true; }
      if (inside(UI.menuButton, x, y)) { loadLevel(state.levelIndex); state.screen = 'menu'; return true; }
      return true;
    }
    return false;
  },
});

function update(dt) {
  state.clock += dt;
  state.messageT = Math.max(0, state.messageT - dt);
  state.tilt.x = input.tilt.x;
  state.tilt.y = input.tilt.y;

  if (state.screen !== 'pause') {
    stepSentries(state.level, dt);
    for (const gate of state.level.turnstiles) {
      gate.angle += gate.dir * (Math.PI * 2 / gate.period) * dt;
    }
  }

  if (state.screen === 'play' && !state.showcase) {
    state.time += dt;
    const events = stepBall(state, dt);
    for (const event of events) handleEvent(event);
    inkAroundBall();
    const last = state.trail[state.trail.length - 1];
    if (!last || Math.hypot(state.ball.x - last.x, state.ball.y - last.y) > 9) {
      state.trail.push({ x: state.ball.x, y: state.ball.y });
      if (state.trail.length > 22) state.trail.shift();
    }
  }

  if (state.screen === 'finish' && Math.random() < 0.35) spawnConfetti();

  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.confetti ? 55 : 340) * dt;
    if (p.confetti) p.vx += Math.sin(state.clock * 4 + p.rot) * 26 * dt;
    p.rot += p.vr * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.life -= dt * 0.75; f.y -= 42 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);

  state.shake *= Math.exp(-7 * dt);
  state.shakeX = (Math.random() - 0.5) * state.shake;
  state.shakeY = (Math.random() - 0.5) * state.shake;
  state.shakeRot = (Math.random() - 0.5) * state.shake * 0.0012;
}

// Showcase scenes (also the attract backdrop): stage a real mid-run moment —
// ball rolling the true road to the exit, map half inked — so a first glance
// shows the whole game: gears, portals, sentries, turnstiles, EXIT, HUD.
function stageMidRun(levelIndex, roadFraction, gearsTaken, stats) {
  loadLevel(levelIndex);
  state.screen = 'play';
  state.showcase = true; // hold the staged moment; any real start clears it
  const { level } = state;
  const at = Math.floor(level.road.length * roadFraction);
  for (let i = 0; i <= at; i++) {
    const [cx, cy] = level.road[i];
    state.visited.add(`${cx},${cy}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < level.cols && y < level.rows && !level.wall[y][x]) {
        state.visited.add(`${x},${y}`);
      }
    }
  }
  const [bx, by] = level.road[at];
  const spot = cellCenter(level, bx, by);
  state.ball.x = spot.x; state.ball.y = spot.y;
  const [nx, ny] = level.road[Math.min(level.road.length - 1, at + 3)];
  const ahead = cellCenter(level, nx, ny);
  const heading = Math.atan2(ahead.y - spot.y, ahead.x - spot.x);
  state.ball.vx = Math.cos(heading) * 330;
  state.ball.vy = Math.sin(heading) * 330;
  state.ball.spin = 2.4;
  state.tilt.x = clamp(Math.cos(heading), -1, 1);
  state.tilt.y = clamp(Math.sin(heading), -1, 1);
  input.tilt.x = state.tilt.x;
  input.tilt.y = state.tilt.y;
  for (let i = Math.max(0, at - 9); i < at; i++) {
    const [cx, cy] = level.road[i];
    const c = cellCenter(level, cx, cy);
    state.trail.push({ x: c.x, y: c.y });
  }
  level.gears.forEach((gear, i) => { gear.taken = i < gearsTaken; });
  state.gearsHeld = gearsTaken;
  if (level.checkpoints[0]) {
    level.checkpoints[0].lit = true;
    state.checkpoint = { x: level.checkpoints[0].x, y: level.checkpoints[0].y };
  }
  state.time = stats.time; state.rolls = stats.rolls; state.resets = stats.resets;
  inkAroundBall();
  say(stats.message);
  state.messageT = 3;
}

function applyHashScene() {
  const scene = window.location.hash.replace('#', '');
  if (scene === 'cover') {
    stageMidRun(1, 0.52, 2, { time: 47, rolls: 38, resets: 1, message: 'One gear left — the EXIT is waiting!' });
  } else if (scene === 'deep') {
    stageMidRun(2, 0.46, 1, { time: 63, rolls: 51, resets: 2, message: 'Vault 3: three sentries, no mercy.' });
  } else if (scene === 'finish') {
    stageMidRun(0, 0.97, 2, { time: 49, rolls: 34, resets: 0, message: '' });
    state.messageT = 0;
    finishLevel();
  } else {
    loadLevel(0);
    state.screen = 'menu';
  }
}

applyHashScene();
window.addEventListener('hashchange', applyHashScene);
window.TILTVault = { state, startLevel, loadLevel };

let previous = performance.now();
function frame(now) {
  const dt = clamp((now - previous) / 1000, 0, 0.033);
  previous = now;
  update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
