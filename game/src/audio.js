// Tiny WebAudio synth: every sound is an oscillator blip shaped by an
// envelope, so the game ships no audio files and loads nothing.

let ctx = null;
let master = null;

export function wakeAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function blip(freq, seconds, type = 'sine', gain = 0.25, slideTo = null, delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + seconds);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

export const sfx = {
  thock(power = 200) { blip(120 + Math.min(160, power * 0.25), 0.09, 'triangle', 0.22, 70); },
  gear() { blip(880, 0.12, 'sine', 0.25); blip(1318, 0.18, 'sine', 0.22, null, 0.07); },
  unlocked() { [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.16, 'triangle', 0.24, null, i * 0.08)); },
  portal() { blip(320, 0.28, 'sine', 0.26, 1180); },
  portalOut() { blip(1180, 0.24, 'sine', 0.22, 420); },
  boost() { blip(240, 0.2, 'sawtooth', 0.1, 720); },
  brake() { blip(190, 0.08, 'square', 0.05, 150); },
  turnstile() { blip(210, 0.1, 'triangle', 0.18, 140); },
  checkpoint() { blip(659, 0.14, 'sine', 0.22); blip(988, 0.2, 'sine', 0.2, null, 0.08); },
  shatter() { blip(1500, 0.3, 'square', 0.16, 180); blip(90, 0.35, 'triangle', 0.3, 45); },
  pit() { blip(620, 0.45, 'sine', 0.26, 70); },
  click() { blip(740, 0.06, 'triangle', 0.16); },
  finish() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => blip(f, 0.3, 'triangle', 0.26, null, i * 0.11));
  },
};
