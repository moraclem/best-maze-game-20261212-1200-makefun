// Camera-drone sentries patrol a corridor stretch, eye sweeping.
// Touch one and the alarm jumps and you are dumped back at the entrance:
// a wrong turn near a sentry costs time, steps and nerve.

export function updateSentries(game, dt) {
  if (!game.maze) return;
  for (const s of game.maze.sentries) {
    s.t += dt * s.speed * s.dir;
    if (s.t >= s.route.length - 1) { s.t = s.route.length - 1; s.dir = -1; }
    if (s.t <= 0) { s.t = 0; s.dir = 1; }
    const i = Math.floor(s.t);
    const a = s.route[i];
    const b = s.route[Math.min(s.route.length - 1, i + 1)];
    const f = s.t - i;
    s.x = a.x + (b.x - a.x) * f;
    s.y = a.y + (b.y - a.y) * f;
    s.faceX = (b.x - a.x) * s.dir || s.faceX || 1;
    s.faceY = (b.y - a.y) * s.dir || 0;
  }
}

export function sentryTouchingPlayer(game) {
  if (!game.maze || game.player.invuln > 0) return null;
  // Forgiving catch radius: brushing a cone is scary, contact is caught.
  return game.maze.sentries.find((s) => Math.hypot(s.x - game.player.px, s.y - game.player.py) < 0.5) || null;
}

export function placeSentryAt(game, index, fraction) {
  const s = game.maze?.sentries[index];
  if (!s) return;
  s.t = fraction * (s.route.length - 1);
  updateSentries(game, 0);
}
