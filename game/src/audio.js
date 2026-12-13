// Lowtide Banner — synthesized sound: tide bells, bowstrings, ember crackle.
// No audio files; everything is oscillators and filtered noise, made on first input.

let ctx = null;
let muted = false;

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, freq = 1200, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ctx.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => { noise(0.12, 0.04, 500); tone(220, 0.1, 'sine', 0.03, 180); },
  sword: () => { noise(0.16, 0.14, 2600); tone(190, 0.14, 'square', 0.05, 90); },
  bow: () => { tone(900, 0.16, 'sawtooth', 0.04, 300); noise(0.1, 0.06, 3200, 0.03); },
  magic: () => { tone(420, 0.3, 'sawtooth', 0.05, 980); noise(0.28, 0.08, 900); },
  heal: () => { tone(784, 0.35, 'sine', 0.07); tone(1175, 0.45, 'sine', 0.06, null, 0.09); },
  hurt: () => tone(140, 0.18, 'square', 0.07, 80),
  miss: () => noise(0.14, 0.05, 1800),
  tide: () => { noise(0.9, 0.1, 420); tone(196, 0.9, 'sine', 0.06, 147); },
  bell: () => { tone(523, 0.7, 'sine', 0.09); tone(1568, 0.5, 'sine', 0.03); },
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.09, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.09, null, i * 0.18)),
  level: () => [659, 880, 1319].forEach((f, i) => tone(f, 0.3, 'sine', 0.07, null, i * 0.08)),
};
