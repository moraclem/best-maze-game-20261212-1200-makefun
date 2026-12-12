// audio.js — every sound is synthesised with WebAudio; no audio files at all.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, startOffset, duration, type = 'sine', gain = 0.12, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + startOffset;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function noiseBurst(duration, gain = 0.08, lowpass = 900) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const frames = Math.floor(ac.sampleRate * duration);
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
}

export const sounds = {
  footstep() { noiseBurst(0.05, 0.025, 700); },
  bump() { tone(82, 0, 0.12, 'triangle', 0.14, 55); noiseBurst(0.06, 0.05, 400); },
  chalk() { noiseBurst(0.14, 0.06, 2600); },
  key() { tone(1318, 0, 0.16, 'sine', 0.12); tone(1760, 0.09, 0.24, 'sine', 0.12); tone(2637, 0.18, 0.3, 'sine', 0.07); },
  oil() { tone(520, 0, 0.18, 'sine', 0.1, 780); },
  thorn() { tone(220, 0, 0.2, 'sawtooth', 0.06, 110); noiseBurst(0.16, 0.07, 1200); },
  deadEnd() { tone(196, 0, 0.22, 'triangle', 0.08, 147); },
  locked() { tone(140, 0, 0.16, 'square', 0.05); tone(140, 0.2, 0.16, 'square', 0.05); },
  compass() { tone(880, 0, 0.35, 'sine', 0.08, 1320); },
  gateCreak() { tone(90, 0, 0.7, 'sawtooth', 0.05, 160); noiseBurst(0.5, 0.03, 500); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.42, 'triangle', 0.13));
    tone(1318, 0.55, 0.7, 'sine', 0.1);
  },
  click() { tone(660, 0, 0.07, 'triangle', 0.07); },
};
