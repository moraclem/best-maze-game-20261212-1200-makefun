// NEON VAULT: Maze Heist - entry point. Wires the vault generator, thief
// movement, sentry patrols, laser grids, minimap chart, HUD and bleeps into
// one playable heist across twelve neon vaults.

import { createGame, startVault, finishVault, SCREENS, announce, ALARM_DECAY_PER_SECOND } from './game-state.js';
import { updatePlayer, pathfindTo, sentryCaughtPlayer, onArriveCell } from './player-movement.js';
import { updateSentries, sentryTouchingPlayer, placeSentryAt } from './sentry-patrols.js';
import { updateLasers, laserAtCell, laserIsOn } from './laser-grids.js';
import { chartAlongPath, markExploredAround } from './minimap-chart.js';
import { drawBackdrop, drawVault, cellFromPoint } from './render-vault.js';
import { drawHud, drawSidePanel, drawToast, drawVaultMenu, drawFinishScreen, drawHelpOverlay, drawPauseOverlay } from './hud.js';
import { createInput } from './input.js';
import { bleeps, setMuted, unlockAudio } from './audio-bleeps.js';
import { VAULT_LEVELS } from './vault-levels.js';

const canvas = document.getElementById('vault-canvas');
const ctx = canvas.getContext('2d');
const game = createGame();
let helpReturn = SCREENS.menu;

function goToMenu() {
  game.screen = SCREENS.menu;
  game.maze = null;
  game.finish = null;
}

function handleButton(id) {
  bleeps.click();
  if (id.startsWith('vault-')) {
    const index = Number(id.slice(6));
    if (index + 1 <= game.progress.unlocked) startVault(game, index);
    return;
  }
  if (id === 'next-vault') startVault(game, Math.min(VAULT_LEVELS.length - 1, game.levelIndex + 1));
  else if (id === 'replay-vault') startVault(game, game.levelIndex);
  else if (id === 'vault-menu') goToMenu();
  else if (id === 'resume') game.screen = SCREENS.playing;
  else if (id === 'close-help') game.screen = helpReturn;
}

const input = createInput(canvas, {
  onDirection() { unlockAudio(); },
  onKey(event) {
    unlockAudio();
    const code = event.code;
    if (code === 'KeyM') {
      game.muted = !game.muted;
      setMuted(game.muted);
      if (game.screen === SCREENS.playing) announce(game, game.muted ? 'SOUND OFF' : 'SOUND ON', 1.2);
      return;
    }
    if (game.screen === SCREENS.menu) {
      const digitMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9, Minus: 10, Equal: 11 };
      if (code in digitMap && digitMap[code] + 1 <= game.progress.unlocked) startVault(game, digitMap[code]);
      else if (code === 'KeyH') { helpReturn = SCREENS.menu; game.screen = SCREENS.help; }
      else if (code === 'Enter' || code === 'Space') startVault(game, Math.min(game.progress.unlocked - 1, VAULT_LEVELS.length - 1));
      return;
    }
    if (game.screen === SCREENS.playing) {
      if (code === 'KeyP' || code === 'Escape') game.screen = SCREENS.paused;
      else if (code === 'KeyR') startVault(game, game.levelIndex);
      else if (code === 'KeyH') { helpReturn = SCREENS.playing; game.screen = SCREENS.help; }
      return;
    }
    if (game.screen === SCREENS.paused) {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') game.screen = SCREENS.playing;
      else if (code === 'KeyR') startVault(game, game.levelIndex);
      return;
    }
    if (game.screen === SCREENS.help) {
      if (code === 'KeyH' || code === 'Escape' || code === 'Enter') game.screen = helpReturn;
      return;
    }
    if (game.screen === SCREENS.finish) {
      if (code === 'Enter' || code === 'Space') {
        if (game.levelIndex < VAULT_LEVELS.length - 1) startVault(game, game.levelIndex + 1);
        else goToMenu();
      } else if (code === 'KeyR') startVault(game, game.levelIndex);
      else if (code === 'Escape') goToMenu();
    }
  },
  onClick(x, y) {
    unlockAudio();
    const button = [...game.buttons].reverse().find((b) => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (button) { handleButton(button.id); return; }
    if (game.screen === SCREENS.playing) {
      const cell = cellFromPoint(game, x, y);
      if (cell) pathfindTo(game, cell.x, cell.y);
    }
  },
});

// Deterministic demo states for screenshots: rich mid-heist moments reached
// entirely through the game's own state and renderer (?demo=cover etc.).
function stageDemoHeist(levelIndex, fraction, stats) {
  startVault(game, levelIndex);
  const maze = game.maze;
  const at = Math.max(4, Math.min(maze.solution.length - 5, Math.floor(maze.solution.length * fraction)));
  const spot = maze.solution[at];
  game.player.x = spot.x; game.player.y = spot.y;
  game.player.px = spot.x; game.player.py = spot.y;
  const ahead = maze.solution[Math.min(maze.solution.length - 1, at + 1)];
  game.player.faceX = Math.sign(ahead.x - spot.x) || 1;
  game.player.faceY = Math.sign(ahead.y - spot.y);
  chartAlongPath(game, maze.solution.slice(0, at + 1), 3);
  markExploredAround(game, maze.exit.x, maze.exit.y, 1);
  maze.doors.forEach((door, i) => {
    if (i < stats.doorsOpen) {
      door.open = true;
      game.keysHeld.add(door.color);
      const card = maze.keycards[i];
      if (card) { card.taken = true; markExploredAround(game, card.x, card.y, 1); }
    }
  });
  const nextCard = maze.keycards[stats.doorsOpen];
  if (nextCard) markExploredAround(game, nextCard.x, nextCard.y, 1);
  maze.loot.forEach((gem, i) => { if (i < stats.loot) { gem.taken = true; markExploredAround(game, gem.x, gem.y, 1); } });
  game.lootGot = Math.min(stats.loot, maze.loot.length);
  game.time = stats.time;
  game.steps = stats.steps;
  game.alarm = stats.alarm;
  game.clock = 0.2;
  maze.sentries.forEach((_, i) => placeSentryAt(game, i, [0.25, 0.7, 0.45, 0.9, 0.15][i % 5]));
  announce(game, stats.toast, 999);
  game.demo = 'staged';
}

function applyDemoParam() {
  const params = new URLSearchParams(globalThis.location.search);
  const demo = params.get('demo');
  if (!demo) return;
  if (demo === 'cover') {
    stageDemoHeist(8, 0.62, { doorsOpen: 2, loot: 6, time: 83, steps: 121, alarm: 38, toast: 'VIOLET KEYCARD AHEAD - THEN THE GOLD EXIT' });
  } else if (demo === 'portal') {
    stageDemoHeist(10, 0.48, { doorsOpen: 1, loot: 7, time: 126, steps: 164, alarm: 57, toast: 'PORTAL SHORTCUT - SENTRY ON PATROL!' });
  } else if (demo === 'menu') {
    game.progress = {
      unlocked: 10,
      stars: [3, 3, 2, 3, 2, 2, 1, 2, 1, 0, 0, 0],
      best: [4210, 3980, 3560, 4105, 3320, 3015, 2680, 2940, 2410, 0, 0, 0],
    };
    goToMenu();
    game.demo = 'menu';
    game.clock = 0.2;
  } else if (demo === 'finish') {
    stageDemoHeist(8, 0.97, { doorsOpen: 3, loot: 9, time: 118, steps: 176, alarm: 24, toast: '' });
    game.player.x = game.maze.exit.x; game.player.y = game.maze.exit.y;
    game.player.px = game.player.x; game.player.py = game.player.y;
    finishVault(game);
    game.toast = '';
  }
}

function update(dt) {
  if (game.demo) return; // staged screenshot state stays exactly as composed
  game.clock += dt;
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 2.2);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 1.8);
  if (game.screen !== SCREENS.playing) return;
  game.time += dt;
  game.alarm = Math.max(0, game.alarm - dt * ALARM_DECAY_PER_SECOND);
  updateLasers(game, dt);
  updateSentries(game, dt);
  updatePlayer(game, dt, input.heldDirection());
  if (game.screen !== SCREENS.playing) return;
  if (sentryTouchingPlayer(game)) sentryCaughtPlayer(game);
  const laser = laserAtCell(game.maze, game.player.x, game.player.y);
  if (laser && laserIsOn(laser, game.clock) && game.player.invuln <= 0 && !game.player.moving) onArriveCell(game);
}

function render() {
  game.buttons = [];
  drawBackdrop(ctx, game);
  if (game.screen === SCREENS.menu) {
    drawVaultMenu(ctx, game);
    return;
  }
  drawVault(ctx, game);
  drawHud(ctx, game);
  drawSidePanel(ctx, game);
  drawToast(ctx, game);
  if (game.screen === SCREENS.finish) drawFinishScreen(ctx, game);
  else if (game.screen === SCREENS.help) drawHelpOverlay(ctx, game);
  else if (game.screen === SCREENS.paused) drawPauseOverlay(ctx, game);
}

applyDemoParam();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
