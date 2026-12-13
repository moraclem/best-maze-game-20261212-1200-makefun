// Run state for one heist: screen, vault, thief, clock, steps, alarm, keys,
// loot and the explored map. Everything the HUD counts lives here.

import { VAULT_LEVELS, vaultLevelAt } from './vault-levels.js';
import { generateVaultMaze, cellKey } from './maze-generator.js';
import { markExploredAround } from './minimap-chart.js';

export const SCREENS = { menu: 'menu', playing: 'playing', paused: 'paused', help: 'help', finish: 'finish' };

export function loadProgress() {
  const fresh = { unlocked: 1, stars: new Array(VAULT_LEVELS.length).fill(0), best: new Array(VAULT_LEVELS.length).fill(0) };
  try {
    const raw = globalThis.localStorage?.getItem('neon-vault-progress');
    if (!raw) return fresh;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved.stars) && saved.stars.length === VAULT_LEVELS.length) return { ...fresh, ...saved };
  } catch { /* private mode: play without saving */ }
  return fresh;
}

export function saveProgress(progress) {
  try { globalThis.localStorage?.setItem('neon-vault-progress', JSON.stringify(progress)); } catch { /* ignore */ }
}

export function createGame() {
  return {
    screen: SCREENS.menu,
    progress: loadProgress(),
    levelIndex: 0,
    level: vaultLevelAt(0),
    maze: null,
    player: { x: 0, y: 0, px: 0, py: 0, faceX: 1, faceY: 0, moving: null, path: [], invuln: 0 },
    keysHeld: new Set(),
    explored: new Set(),
    time: 0, steps: 0, lootGot: 0, alarm: 0, caught: 0,
    toast: '', toastUntil: 0, flash: 0, shake: 0,
    finish: null, demo: null, clock: 0, muted: false,
    buttons: [],
  };
}

export function startVault(game, index) {
  game.levelIndex = Math.max(0, Math.min(VAULT_LEVELS.length - 1, index));
  game.level = vaultLevelAt(game.levelIndex);
  game.maze = generateVaultMaze(game.level);
  game.player = {
    x: game.maze.start.x, y: game.maze.start.y,
    px: game.maze.start.x, py: game.maze.start.y,
    faceX: 1, faceY: 0, moving: null, path: [], invuln: 0,
  };
  game.keysHeld = new Set();
  game.explored = new Set();
  game.time = 0; game.steps = 0; game.lootGot = 0; game.alarm = 0; game.caught = 0;
  game.toast = ''; game.flash = 0; game.shake = 0; game.finish = null;
  game.screen = SCREENS.playing;
  markExploredAround(game, game.player.x, game.player.y, 2);
  announce(game, `VAULT ${String(game.levelIndex + 1).padStart(2, '0')} - ${game.level.name.toUpperCase()}: REACH THE GOLD EXIT`);
  return game;
}

export function announce(game, text, seconds = 2.6) {
  game.toast = text;
  game.toastUntil = game.clock + seconds;
}

export const ALARM_DECAY_PER_SECOND = 1.1; // heat cools slowly between mistakes

export function raiseAlarm(game, amount, why) {
  game.alarm = Math.min(100, game.alarm + amount);
  game.flash = 1;
  if (why) announce(game, why, 2.2);
  return game.alarm >= 100;
}

export function scoreRun(game) {
  const lootBonus = game.lootGot * 250;
  const timePenalty = Math.floor(game.time) * 4;
  const stepPenalty = game.steps * 2;
  const alarmPenalty = Math.floor(game.alarm) * 6 + game.caught * 300;
  const score = Math.max(100, 3000 + game.levelIndex * 400 + lootBonus - timePenalty - stepPenalty - alarmPenalty);
  const par = game.level.par;
  let stars = 1;
  if (game.time <= par * 1.6 && game.alarm < 70) stars = 2;
  if (game.time <= par && game.alarm < 35 && game.lootGot >= Math.ceil(game.maze.loot.length / 2)) stars = 3;
  return { score, stars, lootBonus, timePenalty, stepPenalty };
}

export function finishVault(game) {
  const result = scoreRun(game);
  game.finish = { ...result, time: game.time, steps: game.steps, loot: game.lootGot, lootTotal: game.maze.loot.length, alarm: Math.round(game.alarm) };
  game.screen = SCREENS.finish;
  const i = game.levelIndex;
  game.progress.stars[i] = Math.max(game.progress.stars[i], result.stars);
  game.progress.best[i] = Math.max(game.progress.best[i], result.score);
  game.progress.unlocked = Math.max(game.progress.unlocked, Math.min(VAULT_LEVELS.length, i + 2));
  saveProgress(game.progress);
  return game.finish;
}

export function exploredFraction(game) {
  if (!game.maze) return 0;
  return game.explored.size / (game.maze.cols * game.maze.rows);
}

export function playerCellKey(game) { return cellKey(game.player.x, game.player.y); }
