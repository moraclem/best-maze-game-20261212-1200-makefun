// HUD and screens: the timed, counted run across the top (TIME, STEPS, LOOT,
// KEYS, ALARM), the MAP + objective + legend panel, the twelve-vault select
// menu, the star-rated finish screen, pause and help overlays.

import { VAULT_LEVELS, KEYCARD_COLORS } from './vault-levels.js';
import { drawMinimap, roundRect } from './minimap-chart.js';
import { PANEL_BOX } from './render-vault.js';

const FONT = '"Segoe UI", Arial, sans-serif';

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h, stroke = '#1de9ff') {
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,40,0.92)';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function statBox(ctx, x, label, value, color, w = 138) {
  panel(ctx, x, 14, w, 88, color);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = `900 19px ${FONT}`;
  ctx.fillText(label, x + w / 2, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 38px ${FONT}`;
  ctx.fillText(value, x + w / 2, 74);
  ctx.restore();
}

export function drawHud(ctx, game) {
  ctx.save();
  panel(ctx, 24, 14, 400, 88, '#ffd740');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd740';
  ctx.font = `900 27px ${FONT}`;
  ctx.fillText('NEON VAULT: MAZE HEIST', 42, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 23px ${FONT}`;
  const name = game.maze
    ? `VAULT ${String(game.levelIndex + 1).padStart(2, '0')} - ${game.level.name.toUpperCase()}`
    : 'CHOOSE YOUR VAULT';
  ctx.fillText(name, 42, 74);
  statBox(ctx, 438, 'TIME', formatTime(game.time), '#1de9ff', 132);
  statBox(ctx, 582, 'STEPS', String(game.steps), '#69f0ae', 118);
  statBox(ctx, 712, 'LOOT', game.maze ? `${game.lootGot}/${game.maze.loot.length}` : '0/0', '#ff80ab', 118);
  // Keys held, as coloured keycard chips.
  panel(ctx, 842, 14, 150, 88, '#b388ff');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b388ff';
  ctx.font = `900 19px ${FONT}`;
  ctx.fillText('KEYS', 917, 38);
  KEYCARD_COLORS.forEach((color, i) => {
    const held = game.keysHeld.has(color.id);
    ctx.globalAlpha = held ? 1 : 0.22;
    ctx.fillStyle = color.hex;
    roundRect(ctx, 862 + i * 42, 56, 34, 24, 5); ctx.fill();
    ctx.fillStyle = '#0b0624';
    ctx.font = `900 13px ${FONT}`;
    ctx.fillText('KEY', 879 + i * 42, 69);
    ctx.globalAlpha = 1;
  });
  // Alarm meter.
  panel(ctx, 1004, 14, 252, 88, '#ff1744');
  ctx.fillStyle = '#ff5252';
  ctx.font = `900 19px ${FONT}`;
  ctx.fillText('ALARM', 1130, 38);
  ctx.fillStyle = 'rgba(255,23,68,0.18)';
  roundRect(ctx, 1024, 56, 212, 22, 8); ctx.fill();
  const alarmW = 212 * Math.min(1, game.alarm / 100);
  if (alarmW > 2) {
    const grad = ctx.createLinearGradient(1024, 0, 1236, 0);
    grad.addColorStop(0, '#ffb300'); grad.addColorStop(1, '#ff1744');
    ctx.fillStyle = grad;
    roundRect(ctx, 1024, 56, alarmW, 22, 8); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 17px ${FONT}`;
  ctx.fillText(`${Math.round(game.alarm)}%`, 1130, 68);
  ctx.restore();
}

const LEGEND = [
  ['#ffd740', 'EXIT', 'gold vault door'],
  ['#ff3860', 'KEY', 'keycard opens its door'],
  ['#ff2d95', 'LASER', 'cross only when dark'],
  ['#ff1744', '●', 'sentry drone - avoid!'],
  ['#69f0ae', '◆', 'loot gem, +250'],
  ['#b388ff', '◎', 'portal shortcut'],
];

export function drawSidePanel(ctx, game) {
  drawMinimap(ctx, game, { x: PANEL_BOX.x, y: PANEL_BOX.y, w: PANEL_BOX.w, h: 296 });
  const oy = PANEL_BOX.y + 310;
  panel(ctx, PANEL_BOX.x, oy, PANEL_BOX.w, 104, '#ffd740');
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd740';
  ctx.font = `900 21px ${FONT}`;
  ctx.fillText('OBJECTIVE', PANEL_BOX.x + 18, oy + 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${FONT}`;
  const nextDoor = game.maze?.doors.find((d) => !d.open);
  const objective = !game.maze ? 'Pick a vault to rob.'
    : nextDoor && !game.keysHeld.has(nextDoor.color)
      ? [`Steal the ${nextDoor.label} keycard,`, 'then reach the gold EXIT.']
      : nextDoor
        ? [`Open the ${nextDoor.label} door,`, 'then reach the gold EXIT.']
        : ['All doors open -', 'reach the gold EXIT!'];
  objective.forEach((line, i) => ctx.fillText(line, PANEL_BOX.x + 18, oy + 58 + i * 26));
  ctx.restore();
  const ly = oy + 118;
  panel(ctx, PANEL_BOX.x, ly, PANEL_BOX.w, 190, '#1de9ff');
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1de9ff';
  ctx.font = `900 21px ${FONT}`;
  ctx.fillText('VAULT LEGEND', PANEL_BOX.x + 18, ly + 27);
  LEGEND.forEach(([color, glyph, text], i) => {
    const y = ly + 58 + i * 22;
    ctx.fillStyle = color;
    roundRect(ctx, PANEL_BOX.x + 18, y - 10, 44, 20, 5); ctx.fill();
    ctx.fillStyle = '#0b0624';
    ctx.font = `900 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(glyph, PANEL_BOX.x + 40, y + 1);
    ctx.fillStyle = '#e3f6ff';
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(text, PANEL_BOX.x + 74, y + 1);
  });
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#9be7ff';
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Arrows / WASD move · click tile = pathfind', PANEL_BOX.x + 4, PANEL_BOX.y + PANEL_BOX.h - 34);
  ctx.fillText('P pause   R restart   H help   M mute', PANEL_BOX.x + 4, PANEL_BOX.y + PANEL_BOX.h - 8);
  ctx.restore();
}

export function drawToast(ctx, game) {
  if (!game.toast || game.clock > game.toastUntil) return;
  ctx.save();
  ctx.font = `900 25px ${FONT}`;
  const w = Math.min(860, ctx.measureText(game.toast).width + 56);
  const x = 24 + (888 - w) / 2, y = 716;
  ctx.fillStyle = 'rgba(4,6,26,0.92)';
  ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, 48, 24); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(game.toast, x + w / 2, y + 25);
  ctx.restore();
}

export function drawButton(ctx, game, id, x, y, w, h, label, color = '#00e5ff') {
  game.buttons.push({ id, x, y, w, h });
  ctx.save();
  ctx.shadowColor = color; ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#04101e';
  ctx.font = `900 24px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function starsText(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }

export function drawVaultMenu(ctx, game) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 84px ${FONT}`;
  ctx.fillText('NEON VAULT', 640, 92);
  ctx.shadowColor = '#ff2d95';
  ctx.fillStyle = '#ffd740';
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText('M A Z E   H E I S T', 640, 156);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c8f4ff';
  ctx.font = `700 23px ${FONT}`;
  ctx.fillText('Crack 12 neon vaults: steal keycards, dodge lasers and sentries, grab the loot, reach the gold EXIT.', 640, 202);
  const cols = 4, cardW = 292, cardH = 128, gap = 18;
  const startX = (1280 - cols * cardW - (cols - 1) * gap) / 2;
  const startY = 236;
  VAULT_LEVELS.forEach((level, i) => {
    const x = startX + (i % cols) * (cardW + gap);
    const y = startY + Math.floor(i / cols) * (cardH + gap);
    const locked = i + 1 > game.progress.unlocked;
    game.buttons.push({ id: `vault-${i}`, x, y, w: cardW, h: cardH, disabled: locked });
    ctx.globalAlpha = locked ? 0.45 : 1;
    panel(ctx, x, y, cardW, cardH, level.accent);
    ctx.textAlign = 'left';
    ctx.fillStyle = level.accent;
    ctx.font = `900 20px ${FONT}`;
    ctx.fillText(`VAULT ${String(i + 1).padStart(2, '0')}`, x + 18, y + 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 27px ${FONT}`;
    ctx.fillText(level.name, x + 18, y + 60);
    ctx.fillStyle = '#9be7ff';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`${level.cols}x${level.rows} · ${level.doors} doors · ${level.loot} gems`, x + 18, y + 88);
    const hazards = [level.lasers ? `${level.lasers} lasers` : null, level.sentries ? `${level.sentries} sentries` : null].filter(Boolean);
    ctx.fillText(hazards.length ? hazards.join(' · ') : 'a gentle first lock', x + 18, y + 112);
    ctx.textAlign = 'right';
    if (locked) {
      ctx.fillStyle = '#ff5252';
      ctx.font = `900 30px ${FONT}`;
      ctx.fillText('🔒', x + cardW - 18, y + 32);
      ctx.font = `800 17px ${FONT}`;
      ctx.fillText('LOCKED', x + cardW - 18, y + 112);
    } else {
      ctx.fillStyle = '#ffd740';
      ctx.font = `900 26px ${FONT}`;
      ctx.fillText(starsText(game.progress.stars[i]), x + cardW - 18, y + 30);
      ctx.fillStyle = '#69f0ae';
      ctx.font = `800 17px ${FONT}`;
      ctx.fillText(game.progress.best[i] ? `BEST ${game.progress.best[i]}` : 'UNROBBED', x + cardW - 18, y + 112);
    }
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9be7ff';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('Click a vault (or press 1-9, 0, -, =)  ·  Arrows / WASD move  ·  Click a tile to pathfind  ·  H help', 640, 762);
  ctx.restore();
}

export function drawFinishScreen(ctx, game) {
  const f = game.finish;
  if (!f) return;
  ctx.save();
  ctx.fillStyle = 'rgba(3,4,20,0.72)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 330, 92, 620, 616, '#ffd740');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffd740'; ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffd740';
  ctx.font = `900 56px ${FONT}`;
  ctx.fillText('VAULT CRACKED!', 640, 158);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText(`VAULT ${String(game.levelIndex + 1).padStart(2, '0')} - ${game.level.name.toUpperCase()}`, 640, 206);
  ctx.font = `900 92px ${FONT}`;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < f.stars ? '#ffd740' : 'rgba(255,255,255,0.18)';
    ctx.shadowColor = '#ffd740'; ctx.shadowBlur = i < f.stars ? 26 : 0;
    ctx.fillText('★', 640 + (i - 1) * 118, 292);
  }
  ctx.shadowBlur = 0;
  const rows = [
    ['TIME', formatTime(f.time), '#1de9ff'],
    ['STEPS', String(f.steps), '#69f0ae'],
    ['LOOT GEMS', `${f.loot}/${f.lootTotal}`, '#ff80ab'],
    ['ALARM', `${f.alarm}%`, '#ff5252'],
    ['SCORE', String(f.score), '#ffd740'],
  ];
  rows.forEach(([label, value, color], i) => {
    const y = 372 + i * 52;
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText(label, 440, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 34px ${FONT}`;
    ctx.fillText(value, 840, y);
  });
  const hasNext = game.levelIndex < VAULT_LEVELS.length - 1;
  if (hasNext) drawButton(ctx, game, 'next-vault', 400, 638, 220, 54, 'NEXT VAULT →', '#69f0ae');
  drawButton(ctx, game, 'replay-vault', hasNext ? 640 : 400, 638, 200, 54, 'REPLAY', '#00e5ff');
  if (!hasNext) drawButton(ctx, game, 'vault-menu', 640, 638, 200, 54, 'VAULTS', '#ffd740');
  ctx.restore();
}

export function drawHelpOverlay(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,4,20,0.78)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 300, 110, 680, 580, '#1de9ff');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1de9ff';
  ctx.font = `900 46px ${FONT}`;
  ctx.fillText('HOW TO ROB A VAULT', 640, 172);
  const lines = [
    ['MOVE', 'Arrow keys or WASD - the thief answers at once'],
    ['MOUSE', 'Click any corridor tile to pathfind there'],
    ['KEYCARDS', 'Steal a coloured keycard to open its matching door'],
    ['LASERS', 'Magenta grids blink: cross while dark or alarm +22'],
    ['SENTRIES', 'Red drones patrol: touch one, back to the entrance'],
    ['LOOT', 'Gems are optional score, +250 each, often in dead ends'],
    ['PORTALS', 'Violet rings fold the vault: step in, pop out far away'],
    ['MAP', 'The chart inks in as you explore; EXIT shows once seen'],
    ['ALARM', 'At 100% security dumps you at the entrance, +10s'],
    ['WIN', 'Reach the gold EXIT. Fast, quiet and rich earns 3 stars'],
  ];
  lines.forEach(([label, text], i) => {
    const y = 232 + i * 40;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd740';
    ctx.font = `900 22px ${FONT}`;
    ctx.fillText(label, 492, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 21px ${FONT}`;
    ctx.fillText(text, 516, y);
  });
  drawButton(ctx, game, 'close-help', 530, 632, 220, 50, 'BACK TO THE HEIST', '#69f0ae');
  ctx.restore();
}

export function drawPauseOverlay(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,4,20,0.66)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 440, 250, 400, 300, '#ffd740');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd740';
  ctx.font = `900 54px ${FONT}`;
  ctx.fillText('PAUSED', 640, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('The vault holds its breath.', 640, 382);
  drawButton(ctx, game, 'resume', 520, 420, 240, 54, 'RESUME', '#69f0ae');
  drawButton(ctx, game, 'vault-menu', 520, 488, 240, 54, 'VAULTS', '#00e5ff');
  ctx.restore();
}
