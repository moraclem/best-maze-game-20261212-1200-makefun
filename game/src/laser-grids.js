// Laser grids blink on a timer: cross while dark, or trip the alarm.
// The blink is readable - a warning flicker before the beams come back.

export function laserIsOn(laser, clock) {
  const phase = (clock + laser.phase) % laser.period;
  return phase < laser.onFor;
}

export function laserWarning(laser, clock) {
  const phase = (clock + laser.phase) % laser.period;
  return phase >= laser.period - 0.45; // flicker warning before beams return
}

export function laserAtCell(maze, x, y) {
  return maze.lasers.find((l) => l.x === x && l.y === y) || null;
}

export function updateLasers(game, dt) {
  // Lasers are pure functions of the clock; this hook exists so the main loop
  // has one obvious place where grid state advances each frame.
  game.laserClock = (game.laserClock || 0) + dt;
}
