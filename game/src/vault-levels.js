// The twelve vaults of the heist: each one a bigger, meaner maze than the last.
// Sizes, keycards, lasers, sentries, loot and portals all scale up vault by vault,
// so later mazes are harder for a stated reason, never just longer.

export const KEYCARD_COLORS = [
  { id: 'ruby', label: 'RUBY', hex: '#ff3860' },
  { id: 'amber', label: 'AMBER', hex: '#ffb300' },
  { id: 'violet', label: 'VIOLET', hex: '#b388ff' },
];

export const VAULT_LEVELS = [
  { name: 'Lobby Lockbox',   cols: 13, rows: 9,  seed: 1101, doors: 1, lasers: 0, sentries: 0, loot: 5,  portals: 0, braid: 2,  accent: '#00e5ff', par: 55 },
  { name: 'Teller Tunnels',  cols: 15, rows: 10, seed: 2202, doors: 1, lasers: 2, sentries: 0, loot: 6,  portals: 0, braid: 3,  accent: '#00e5ff', par: 70 },
  { name: 'Camera Alley',    cols: 15, rows: 11, seed: 3303, doors: 1, lasers: 2, sentries: 1, loot: 7,  portals: 0, braid: 3,  accent: '#18ffff', par: 85 },
  { name: 'Laser Ledger',    cols: 17, rows: 11, seed: 4404, doors: 2, lasers: 4, sentries: 1, loot: 8,  portals: 0, braid: 4,  accent: '#40c4ff', par: 105 },
  { name: 'Gem Gallery',     cols: 17, rows: 12, seed: 5505, doors: 2, lasers: 4, sentries: 2, loot: 10, portals: 0, braid: 4,  accent: '#69f0ae', par: 120 },
  { name: 'Portal Pantry',   cols: 19, rows: 12, seed: 6606, doors: 2, lasers: 5, sentries: 2, loot: 10, portals: 1, braid: 5,  accent: '#b388ff', par: 135 },
  { name: 'Sentry Spiral',   cols: 19, rows: 13, seed: 7707, doors: 2, lasers: 6, sentries: 3, loot: 11, portals: 1, braid: 5,  accent: '#ff80ab', par: 150 },
  { name: 'The Mint Maze',   cols: 21, rows: 13, seed: 8808, doors: 2, lasers: 7, sentries: 3, loot: 12, portals: 1, braid: 6,  accent: '#ffd740', par: 170 },
  { name: 'Neon Strongroom', cols: 21, rows: 14, seed: 9909, doors: 3, lasers: 8, sentries: 3, loot: 13, portals: 1, braid: 6,  accent: '#00e5ff', par: 190 },
  { name: 'Vault of Echoes', cols: 23, rows: 14, seed: 10110, doors: 3, lasers: 9, sentries: 4, loot: 14, portals: 2, braid: 7, accent: '#7c4dff', par: 215 },
  { name: 'Crown Circuit',   cols: 23, rows: 15, seed: 11111, doors: 3, lasers: 10, sentries: 4, loot: 15, portals: 2, braid: 7, accent: '#69f0ae', par: 240 },
  { name: 'The Grand Vault', cols: 25, rows: 15, seed: 12112, doors: 3, lasers: 12, sentries: 5, loot: 18, portals: 2, braid: 8, accent: '#ffd740', par: 275 },
];

export function vaultLevelAt(index) {
  return VAULT_LEVELS[Math.max(0, Math.min(VAULT_LEVELS.length - 1, index))];
}

export function describeVault(level, index) {
  const bits = [`${level.cols}x${level.rows} maze`];
  if (level.doors) bits.push(`${level.doors} keycard door${level.doors > 1 ? 's' : ''}`);
  if (level.lasers) bits.push(`${level.lasers} lasers`);
  if (level.sentries) bits.push(`${level.sentries} sentries`);
  if (level.portals) bits.push('portals');
  return `VAULT ${String(index + 1).padStart(2, '0')} - ${level.name}: ${bits.join(', ')}`;
}
