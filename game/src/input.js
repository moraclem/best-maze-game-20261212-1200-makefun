// Input: arrow keys / WASD lean the vault, dragging the mouse leans it the
// same way. A fresh tilt direction counts as one "roll" on the HUD, so the
// run is counted as well as timed.

import { clamp } from './config.js';

const KEY_DIRS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas, hooks) {
  const held = new Set();
  const input = {
    tilt: { x: 0, y: 0 },
    dragTilt: null,
    lastDirKey: '',
  };

  function recompute() {
    let x = 0, y = 0;
    for (const code of held) { x += KEY_DIRS[code][0]; y += KEY_DIRS[code][1]; }
    if (input.dragTilt) { x = input.dragTilt.x; y = input.dragTilt.y; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    input.tilt.x = x; input.tilt.y = y;
    const dirKey = len < 0.25 ? '' : `${Math.round(x * 2)},${Math.round(y * 2)}`;
    if (dirKey && dirKey !== input.lastDirKey) hooks.onRoll();
    input.lastDirKey = dirKey;
  }

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      held.add(event.code);
      event.preventDefault();
      hooks.onFirstGesture();
      recompute();
    } else if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    else if (event.code === 'KeyR') hooks.onRestart();
    else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      hooks.onConfirm();
    }
    else if (event.code === 'Digit1') hooks.onPickLevel(0);
    else if (event.code === 'Digit2') hooks.onPickLevel(1);
    else if (event.code === 'Digit3') hooks.onPickLevel(2);
  });
  window.addEventListener('keyup', (event) => {
    if (KEY_DIRS[event.code]) { held.delete(event.code); recompute(); }
  });

  let dragStart = null;
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('pointerdown', (event) => {
    hooks.onFirstGesture();
    const point = canvasPoint(event);
    if (hooks.onClick(point.x, point.y)) return;
    dragStart = point;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragStart) return;
    const point = canvasPoint(event);
    input.dragTilt = {
      x: clamp((point.x - dragStart.x) / 130, -1, 1),
      y: clamp((point.y - dragStart.y) / 130, -1, 1),
    };
    recompute();
  });
  const endDrag = () => { dragStart = null; input.dragTilt = null; recompute(); };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  return input;
}
