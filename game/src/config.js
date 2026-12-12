// TILTVault tuning and palette: every number the other modules share lives here,
// so the feel of the roll can be adjusted in one place.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 28, y: 92, width: 900, height: 600 };   // maze play area
export const PANEL = { x: 952, y: 92, width: 300, height: 600 };  // HUD + minimap column

export const PALETTE = {
  cream: '#fff6e0', paper: '#ffedc4', floorA: '#ffefc9', floorB: '#ffe3ae',
  wall: '#0e7c74', wallTop: '#17a398', wallEdge: '#0a5a54', wallShadow: 'rgba(94,58,16,.28)',
  coral: '#ff6b4a', coralDark: '#d94f30', teal: '#0e7c74', ink: '#274036',
  brass: '#f2b33d', brassDark: '#b97a17', gold: '#ffd166',
  portalA: '#ff5d8f', portalB: '#3aa7ff', sentry: '#e23b3b',
  pit: '#3b2d4d', boost: '#ffb703', brake: '#7fb3d5', gear: '#e8a13a',
  panel: '#fffaf0', panelEdge: '#e5cf9f', muted: '#8a6a3b',
};

export const PHYSICS = {
  gravity: 1500,        // px/s^2 at full tilt
  friction: 0.55,       // velocity kept per second is exp(-friction*dt) scaled below
  dragPerSecond: 1.15,  // exponential damping rate
  maxSpeed: 560,
  bounce: 0.42,         // wall restitution: a firm thock, not a pinball
  ballRadiusCells: 0.34,
  boostAccel: 650,      // plus an entry impulse; always weaker than full tilt,
                        // so a boost can never trap the ball against gravity
  brakeDrag: 4.2,
  portalCooldown: 0.7,  // seconds before a portal can fire again
  sentryPenalty: 5,     // seconds added when a sentry shatters the ball
  pitPenalty: 3,
};

export const LEVEL_PLANS = [
  { name: 'Vault 1 · Warm-Up Tilt', cols: 21, rows: 13, gears: 2, sentries: 1,
    turnstiles: 1, pits: 2, boosts: 2, brakes: 1, checkpoints: 1, braid: 0.16, par: 55 },
  { name: 'Vault 2 · Sentry Rails', cols: 25, rows: 15, gears: 3, sentries: 2,
    turnstiles: 2, pits: 3, boosts: 3, brakes: 2, checkpoints: 1, braid: 0.13, par: 85 },
  { name: 'Vault 3 · The Deep Tilt', cols: 29, rows: 17, gears: 3, sentries: 3,
    turnstiles: 3, pits: 5, boosts: 3, brakes: 2, checkpoints: 2, braid: 0.11, par: 120 },
];

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function clamp(value, lo, hi) { return Math.max(lo, Math.min(hi, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
