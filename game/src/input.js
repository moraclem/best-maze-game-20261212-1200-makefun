// input.js — keyboard and mouse, translated into plain game intents.

const KEY_DIRECTIONS = {
  arrowup: { dx: 0, dy: -1 }, w: { dx: 0, dy: -1 },
  arrowdown: { dx: 0, dy: 1 }, s: { dx: 0, dy: 1 },
  arrowleft: { dx: -1, dy: 0 }, a: { dx: -1, dy: 0 },
  arrowright: { dx: 1, dy: 0 }, d: { dx: 1, dy: 0 },
};

// handlers: onMove(dir), onCompass(), onChalk(), onRestart(), onMute(),
//           onConfirm(), onCanvasClick(px, py) in canvas coordinates.
export function attachInput(canvas, handlers) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (KEY_DIRECTIONS[key]) {
      event.preventDefault();
      handlers.onMove(KEY_DIRECTIONS[key]);
    } else if (key === ' ') {
      event.preventDefault();
      handlers.onCompass();
    } else if (key === 'c') handlers.onChalk();
    else if (key === 'r') handlers.onRestart();
    else if (key === 'm') handlers.onMute();
    else if (key === 'enter') handlers.onConfirm();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onCanvasClick(px, py);
  });
}

export function pointInRect(px, py, rect) {
  return rect && px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}
