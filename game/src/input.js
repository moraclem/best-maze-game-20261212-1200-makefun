// Keyboard and mouse input: arrows/WASD held for continuous movement,
// clicks converted to canvas coordinates for buttons and tile pathfinding.

const KEY_DIRECTIONS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function createInput(canvas, handlers) {
  const held = [];
  const input = {
    heldDirection() { return held.length ? held[held.length - 1] : null; },
    clearHeld() { held.length = 0; },
  };
  globalThis.addEventListener('keydown', (event) => {
    const dir = KEY_DIRECTIONS[event.code];
    if (dir) {
      event.preventDefault();
      if (event.repeat) return; // held-key auto-repeat must not re-trigger steps
      if (!held.includes(dir)) held.push(dir);
      handlers.onDirection?.(dir);
      return;
    }
    handlers.onKey?.(event);
  });
  globalThis.addEventListener('keyup', (event) => {
    const dir = KEY_DIRECTIONS[event.code];
    if (!dir) return;
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
  });
  globalThis.addEventListener('blur', () => input.clearHeld());
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    handlers.onClick?.(x, y);
  });
  return input;
}

export function directionForKey(code) { return KEY_DIRECTIONS[code] || null; }
