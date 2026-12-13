// WebAudio bleeps, synthesised on the fly: no audio files, no network.
// Every pickup, door, laser zap and alarm has its own little voice.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = Boolean(value); }
export function isMuted() { return muted; }

function audioContext() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function unlockAudio() {
  const ac = audioContext();
  if (ac && ac.state === 'suspended') ac.resume();
}

function tone(freq, dur, type = 'square', gain = 0.05, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const bleeps = {
  step() { tone(220, 0.04, 'triangle', 0.015); },
  bump() { tone(90, 0.09, 'sine', 0.06, 60); },
  keycard() { tone(880, 0.09, 'square', 0.045); tone(1318, 0.14, 'square', 0.045, null, 0.08); },
  door() { tone(330, 0.16, 'sawtooth', 0.04, 660); tone(990, 0.12, 'square', 0.035, null, 0.14); },
  locked() { tone(196, 0.12, 'square', 0.05); tone(185, 0.16, 'square', 0.05, null, 0.11); },
  loot() { tone(1568, 0.07, 'sine', 0.05); tone(2093, 0.11, 'sine', 0.045, null, 0.06); },
  laser() { tone(1400, 0.22, 'sawtooth', 0.06, 180); },
  alarm() { tone(740, 0.14, 'square', 0.055); tone(740, 0.14, 'square', 0.055, null, 0.18); },
  portal() { tone(420, 0.3, 'sine', 0.06, 1680); },
  deadEnd() { tone(160, 0.14, 'triangle', 0.05, 110); },
  click() { tone(660, 0.05, 'square', 0.03); },
  win() { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.24, 'square', 0.05, null, i * 0.12)); },
  caught() { [660, 520, 390, 260].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.05, null, i * 0.13)); },
};
